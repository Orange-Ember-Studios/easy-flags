import { getRepositoryRegistry } from "@infrastructure/registry";
import type { PaymentGateway } from "@application/ports/repositories";
import type { PaymentStatus } from "@domain/entities";
import { PricingService } from "./pricing.service";
import { WompiPaymentGateway } from "@infrastructure/adapters/wompi.adapter";

const TERMINAL_STATUSES: PaymentStatus[] = ["APPROVED", "DECLINED", "VOIDED", "ERROR"];
const GEOIP_TIMEOUT_MS = 3000;
const DEFAULT_COUNTRY = "CO";

export class PaymentService {
  private static instance: PaymentService | null = null;
  private paymentGateway: PaymentGateway;

  constructor(paymentGateway: PaymentGateway) {
    this.paymentGateway = paymentGateway;
  }

  static getInstance(): PaymentService {
    if (!this.instance) {
      this.instance = new PaymentService(new WompiPaymentGateway());
    }
    return this.instance;
  }

  async getAcceptanceTokens() {
    const merchantInfo = await this.paymentGateway.getMerchantInfo();
    return {
      acceptanceToken: merchantInfo.presigned_acceptance?.acceptance_token,
      acceptanceText: merchantInfo.presigned_acceptance?.permalink,
      dataPrivacyToken: merchantInfo.presigned_personal_data_auth?.acceptance_token,
      dataPrivacyText: merchantInfo.presigned_personal_data_auth?.permalink,
    };
  }

  async initializePayment(
    userId: number,
    planSlug: string,
    ip: string = "",
    customerData?: {
      phoneNumber?: string;
      phoneNumberPrefix?: string;
      legalId?: string;
      legalIdType?: string;
      addressLine1?: string;
      city?: string;
      region?: string;
    }
  ) {
    const registry = getRepositoryRegistry();
    const userRepo = registry.getUserRepository();
    const planRepo = registry.getPricingPlanRepository();
    const paymentRepo = registry.getPaymentRepository();

    const user = await userRepo.findById(userId);
    if (!user) {
      throw new Error("User not found");
    }
    const plan = await planRepo.findBySlug(planSlug);
    if (!plan) {
      throw new Error("Pricing plan not found");
    }
    const country = await this.detectCountry(ip);
    let currency = "USD";
    let amount = plan.price_usd;
    if (country === "CO") {
      currency = "COP";
      amount = plan.price_cop;
    }
    const reference = `EF-USR-${userId}-${plan.id}-${Date.now()}`;
    const amountInCents = Math.round(amount * 100);
    const normalizedCurrency = currency.toUpperCase();
    const publicKey = this.paymentGateway.getPublicKey();
    if (!publicKey) {
      throw new Error("Wompi Public Key is not configured.");
    }
    const transaction = await paymentRepo.create({
      user_id: userId,
      pricing_plan_id: plan.id,
      amount,
      currency: normalizedCurrency,
      reference,
      status: "PENDING",
    });
    const signature = this.paymentGateway.generateIntegritySignature(
      reference,
      amountInCents,
      normalizedCurrency
    );
    const acceptance = await this.getAcceptanceTokens();
    return {
      transaction,
      signature,
      publicKey,
      amountInCents,
      currency: normalizedCurrency,
      country,
      acceptance,
      customer: {
        email: user.email,
        fullName: user.username,
        phoneNumber: customerData?.phoneNumber || "",
        phoneNumberPrefix: customerData?.phoneNumberPrefix || "+57",
        legalId: customerData?.legalId,
        legalIdType: customerData?.legalIdType,
      },
      shippingAddress: customerData?.addressLine1 ? {
        addressLine1: customerData.addressLine1,
        city: customerData.city || "",
        phoneNumber: customerData.phoneNumber || "",
        region: customerData.region || "",
        country: "CO"
      } : undefined
    };
  }

  async updatePaymentStatus(transactionId: number, status: PaymentStatus): Promise<void> {
    const registry = getRepositoryRegistry();
    const paymentRepo = registry.getPaymentRepository();
    const planRepo = registry.getPricingPlanRepository();
    const subRepo = registry.getUserSubscriptionRepository();
    const userRepo = registry.getUserRepository();

    const existing = await paymentRepo.findById(transactionId);
    if (!existing) {
      return;
    }
    if (TERMINAL_STATUSES.includes(existing.status)) {
      return;
    }
    if (existing.status === status) {
      return;
    }
    await paymentRepo.update(transactionId, { status });
    const tx = await paymentRepo.findById(transactionId);
    if (!tx) {
      return;
    }
    const user = await userRepo.findById(tx.user_id);
    const plan = await planRepo.findById(tx.pricing_plan_id);
    if (status === "APPROVED" && user && plan) {
      try {
        const { EmailService } = await import("./email.service");
        await EmailService.getInstance().sendPurchaseConfirmationEmail(
          user.email,
          plan.name,
          tx.amount,
          tx.currency,
          status
        );
      } catch (emailError) {
        console.error("Failed to send payment update email:", emailError);
      }
    }
    if (status === "APPROVED") {
      if (plan) {
        await PricingService.getInstance().assignPlanToUser(tx.user_id, plan.slug);
      }
    } else if (status === "VOIDED") {
      const subscription = await subRepo.findByUserId(tx.user_id);
      if (subscription) {
        await subRepo.update(subscription.id, { status: "canceled" });
        console.log(`Subscription ${subscription.id} cancelled due to payment ${transactionId} being voided.`);
      }
    }
  }

  async processPayment(
    userId: number,
    paymentData: {
      token: string;
      acceptance_token: string;
      personal_data_auth_token: string;
      reference: string;
      amountInCents?: number;
      currency?: string;
      customerData: any;
      shippingAddress?: any;
    }
  ) {
    const registry = getRepositoryRegistry();
    const paymentRepo = registry.getPaymentRepository();

    const transaction = await paymentRepo.findByReference(paymentData.reference);
    if (!transaction || transaction.user_id !== userId) {
      throw new Error("Transaction not found or unauthorized");
    }
    if (TERMINAL_STATUSES.includes(transaction.status)) {
      throw new Error("Transaction already processed");
    }
    const expectedAmountInCents = Math.round(transaction.amount * 100);
    const expectedCurrency = transaction.currency.toUpperCase();
    if (
      paymentData.amountInCents !== undefined &&
      paymentData.amountInCents !== expectedAmountInCents
    ) {
      throw new Error("Payment amount does not match the stored transaction amount");
    }
    if (
      paymentData.currency !== undefined &&
      paymentData.currency.toUpperCase() !== expectedCurrency
    ) {
      throw new Error("Payment currency does not match the stored transaction currency");
    }
    const signature = this.paymentGateway.generateIntegritySignature(
      paymentData.reference,
      expectedAmountInCents,
      expectedCurrency
    );
    const payload = {
      amount_in_cents: expectedAmountInCents,
      currency: expectedCurrency,
      signature,
      customer_email: paymentData.customerData.email,
      payment_method: {
        type: "CARD",
        token: paymentData.token,
        installments: 1,
      },
      reference: paymentData.reference,
      acceptance_token: paymentData.acceptance_token,
      accept_personal_auth: paymentData.personal_data_auth_token,
      customer_data: {
        phone_number: `${paymentData.customerData.phoneNumberPrefix || "+57"}${paymentData.customerData.phoneNumber}`.replace(/\+/g, ""),
        full_name: paymentData.customerData.fullName,
        legal_id: paymentData.customerData.legalId,
        legal_id_type: paymentData.customerData.legalIdType,
      },
      shipping_address: paymentData.shippingAddress ? {
        address_line_1: paymentData.shippingAddress.addressLine1,
        city: paymentData.shippingAddress.city,
        phone_number: paymentData.shippingAddress.phoneNumber,
        region: paymentData.shippingAddress.region,
        country: "CO",
      } : undefined,
    };
    const wompiTx = await this.paymentGateway.createTransaction(payload);
    const paymentStatus = this.mapWompiStatus(wompiTx.status);
    await paymentRepo.update(transaction.id, {
      external_id: wompiTx.id,
    });
    await this.updatePaymentStatus(transaction.id, paymentStatus);
    return wompiTx;
  }

  async syncTransactionStatus(transactionId: number): Promise<void> {
    const registry = getRepositoryRegistry();
    const paymentRepo = registry.getPaymentRepository();
    const transaction = await paymentRepo.findById(transactionId);
    if (!transaction) {
      throw new Error("Transaction not found");
    }
    if (!transaction.external_id) {
      return;
    }
    const wompiTx = await this.paymentGateway.getTransactionStatus(transaction.external_id);
    const newStatus = this.mapWompiStatus(wompiTx.status);
    if (newStatus !== transaction.status) {
      await this.updatePaymentStatus(transaction.id, newStatus);
    }
  }

  private async detectCountry(ip: string): Promise<string> {
    if (!ip || ip === "::1" || ip === "127.0.0.1" || ip === "localhost") {
      return DEFAULT_COUNTRY;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), GEOIP_TIMEOUT_MS);
    try {
      const response = await fetch(`https://ipapi.co/${ip}/country/`, {
        signal: controller.signal,
      });
      if (response.ok) {
        const country = (await response.text()).trim().toUpperCase();
        if (/^[A-Z]{2}$/.test(country)) {
          return country;
        }
      }
    } catch (e) {
      console.error("GeoIP Error:", e);
    } finally {
      clearTimeout(timeout);
    }
    return DEFAULT_COUNTRY;
  }

  async handleWebhook(payload: any, signature: string): Promise<boolean> {
    const isValid = this.paymentGateway.verifyWebhookSignature(payload, signature);
    if (!isValid) {
      return false;
    }
    const wompiTx = payload?.data?.transaction;
    if (!wompiTx || !wompiTx.reference) {
      console.warn("Webhook event ignored: missing transaction data");
      return true;
    }
    const externalId = wompiTx.id;
    const status = wompiTx.status;
    const reference = wompiTx.reference;
    const registry = getRepositoryRegistry();
    const paymentRepo = registry.getPaymentRepository();
    const transaction = await paymentRepo.findByReference(reference);
    if (!transaction) {
      console.warn(`Webhook event ignored: unknown reference ${reference}`);
      return true;
    }
    const paymentStatus = this.mapWompiStatus(status);
    await paymentRepo.update(transaction.id, {
      external_id: externalId,
    });
    await this.updatePaymentStatus(transaction.id, paymentStatus);
    return true;
  }

  public mapWompiStatus(wompiStatus: string): PaymentStatus {
    switch (wompiStatus) {
      case "APPROVED":
        return "APPROVED";
      case "DECLINED":
        return "DECLINED";
      case "VOIDED":
        return "VOIDED";
      case "ERROR":
        return "ERROR";
      default:
        return "PENDING";
    }
  }
}
