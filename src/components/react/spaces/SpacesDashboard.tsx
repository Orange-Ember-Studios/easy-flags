import React, { useEffect, useState } from "react";
import { useTranslate, useLocalizedPath } from "@/infrastructure/i18n/context";
import type { AvailableLanguages } from "@/infrastructure/i18n/locales";
import { Icon } from "@/components/react/shared/Icon";
import { Modal } from "@/components/react/shared/Modals";

interface Space {
  id: number;
  name: string;
  slug: string;
  description?: string;
  owner_id: number;
  members_count?: number;
  created_at: string;
}


interface SpacesDashboardProps {
  initialLocale?: AvailableLanguages;
}

export default function SpacesDashboard({ initialLocale }: SpacesDashboardProps) {
  const t = useTranslate(initialLocale);
  const l = useLocalizedPath();
  const [spaces, setSpaces] = useState<Space[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [newSpaceName, setNewSpaceName] = useState("");
  const [newSpaceDescription, setNewSpaceDescription] = useState("");
  const [isCreating, setIsCreating] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [activeSpace, setActiveSpace] = useState<Space | null>(null);
  const [isUpdating, setIsUpdating] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [isSchematicOpen, setIsSchematicOpen] = useState(false);

  useEffect(() => {
    fetchSpaces();
  }, []);

  const fetchSpaces = async () => {
    try {
      const response = await fetch("/api/spaces");
      if (response.ok) {
        const data = (await response.json()) as { data?: Space[] };
        setSpaces(data.data || []);
      }
    } catch (error) {
      console.error("Failed to fetch spaces:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleCreateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsCreating(true);

    try {
      const response = await fetch("/api/spaces", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newSpaceName,
          description: newSpaceDescription,
        }),
      });

      if (response.ok) {
        setNewSpaceName("");
        setNewSpaceDescription("");
        setShowCreateModal(false);
        await fetchSpaces();
      }
    } catch (error) {
      console.error("Failed to create space:", error);
    } finally {
      setIsCreating(false);
    }
  };

  const handleUpdateSpace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeSpace) return;
    setIsUpdating(true);

    try {
      const response = await fetch(`/api/spaces/${activeSpace.slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editName,
          description: editDescription,
        }),
      });

      if (response.ok) {
        setShowEditModal(false);
        setActiveSpace(null);
        await fetchSpaces();
      }
    } catch (error) {
      console.error("Failed to update space:", error);
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDeleteSpace = async () => {
    if (!activeSpace) return;
    setIsDeleting(true);

    try {
      const response = await fetch(`/api/spaces/${activeSpace.slug}`, {
        method: "DELETE",
        credentials: "include",
      });

      if (response.ok) {
        setShowDeleteModal(false);
        setActiveSpace(null);
        await fetchSpaces();
      }
    } catch (error) {
      console.error("Failed to delete space:", error);
    } finally {
      setIsDeleting(false);
    }
  };

  const openEditModal = (e: React.MouseEvent, space: Space) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveSpace(space);
    setEditName(space.name);
    setEditDescription(space.description || "");
    setShowEditModal(true);
  };

  const openDeleteModal = (e: React.MouseEvent, space: Space) => {
    e.preventDefault();
    e.stopPropagation();
    setActiveSpace(space);
    setShowDeleteModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-4">
        <div className="w-10 h-10 border-2 border-line border-t-accent rounded-full animate-spin"></div>
        <p className="text-fg-muted text-sm">{t('spaces.loading')}</p>
      </div>
    );
  }

  const filteredSpaces = spaces.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.description?.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const inputClass =
    "w-full h-[52px] bg-surface-2 border border-line rounded-md px-4 text-fg text-sm placeholder:text-fg-muted focus:border-accent transition-colors";

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 py-8 sm:py-10 animate-in fade-in duration-500">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <h1 className="text-[28px] sm:text-[32px] font-bold text-fg tracking-tight mb-1">
            {t('spaces.yourSpaces')}
          </h1>
          <p className="text-sm text-fg-secondary">
            {t('spaces.dashboardDescription')}
          </p>
        </div>

        <div className="flex items-center gap-2 w-full md:w-auto">
          <div className="relative flex-1 md:w-64">
            <div className="absolute left-3 top-1/2 -translate-y-1/2 text-fg-muted pointer-events-none">
              <Icon name="Search" size={16} />
            </div>
            <input
              type="search"
              placeholder={t('spaces.searchPlaceholder')}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 bg-surface-2 border border-line rounded-md pl-10 pr-4 text-sm text-fg placeholder:text-fg-muted focus:border-accent transition-colors"
            />
          </div>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary gap-2 shrink-0"
          >
            <Icon name="Plus" size={16} />
            <span className="hidden sm:inline">{t('spaces.createButton')}</span>
          </button>
        </div>
      </div>

      <div className="border border-line rounded-lg bg-surface-1">
        <button
          onClick={() => setIsSchematicOpen((v) => !v)}
          aria-expanded={isSchematicOpen}
          className="w-full min-h-11 flex items-center gap-3 px-4 py-3 text-left"
        >
          <span className="w-8 h-8 rounded-md bg-accent/10 flex items-center justify-center text-accent shrink-0">
            <Icon name="Folder" size={16} />
          </span>
          <span className="flex-1 min-w-0">
            <span className="block text-sm font-medium text-fg">{t('spaces.systemArch')}</span>
            <span className="block text-xs text-fg-muted truncate">{t('spaces.archDesc')}</span>
          </span>
          <Icon
            name="ChevronDown"
            size={18}
            className={`text-fg-muted shrink-0 transition-transform ${isSchematicOpen ? "rotate-180" : ""}`}
          />
        </button>

        {isSchematicOpen && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 px-4 pb-4 font-mono text-xs">
            <HierNode icon={<Icon name="Box" size={16} />} label={t('spaces.hierSpace')} value="Acme Corp" color="text-accent" />
            <HierNode icon={<Icon name="Globe" size={16} />} label={t('spaces.hierEnv')} value="Production" color="text-ok" />
            <HierNode icon={<Icon name="Globe" size={16} />} label={t('spaces.hierEnv')} value="Staging" color="text-fg-secondary" />
            <HierNode icon={<Icon name="Settings" size={16} />} label={t('spaces.hierFlags')} value="Ruleset" color="text-warn" />
          </div>
        )}
      </div>

      {spaces.length === 0 ? (
        <div className="text-center py-16 px-6 rounded-lg border border-dashed border-line flex flex-col items-center justify-center">
          <div className="mb-6 text-accent">
            <Icon name="Rocket" size={48} />
          </div>
          <h2 className="text-xl font-semibold text-fg mb-2">{t('spaces.launchTitle')}</h2>
          <p className="text-sm text-fg-secondary max-w-md mx-auto mb-6 leading-relaxed">
            {t('spaces.launchDesc')}
          </p>
          <button
            onClick={() => setShowCreateModal(true)}
            className="btn-primary gap-2"
          >
            <Icon name="Plus" size={16} />
            {t('spaces.buildWorkspace')}
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredSpaces.map((space) => (
            <a
              key={space.id}
              href={l(`/spaces/${space.slug}`)}
              className="group relative card flex flex-col hover:border-accent/40 transition-colors"
            >
              <div className="flex items-start justify-between gap-2 mb-4">
                <div className="w-10 h-10 rounded-md bg-accent/10 flex items-center justify-center text-accent border border-accent/10">
                  <Icon name="Folder" size={20} />
                </div>
                <div className="flex items-center gap-1">
                  <button
                    onClick={(e) => openEditModal(e, space)}
                    className="w-11 h-11 rounded-md flex items-center justify-center text-fg-muted hover:text-accent hover:bg-surface-2 transition-colors"
                    title={t('common.edit')}
                  >
                    <Icon name="Edit" size={16} />
                  </button>
                  <button
                    onClick={(e) => openDeleteModal(e, space)}
                    className="w-11 h-11 rounded-md flex items-center justify-center text-fg-muted hover:text-bad hover:bg-bad/10 transition-colors"
                    title={t('common.delete')}
                  >
                    <Icon name="Trash2" size={16} />
                  </button>
                </div>
              </div>

              <div className="mb-6">
                <h3 className="text-base font-semibold text-fg group-hover:text-accent transition-colors mb-1 wrap-break-word">
                  {space.name}
                </h3>
                {space.description ? (
                  <p className="text-fg-secondary text-sm leading-relaxed line-clamp-2">
                    {space.description}
                  </p>
                ) : (
                  <p className="text-fg-muted text-xs italic">{t('spaces.noDescription')}</p>
                )}
              </div>

              <div className="mt-auto pt-4 border-t border-line flex items-center justify-between text-xs text-fg-muted">
                <div className="flex items-center gap-1.5">
                  <Icon name="Calendar" size={12} />
                  <span>{new Date(space.created_at).toLocaleDateString()}</span>
                </div>
                {space.members_count !== undefined && (
                  <div className="flex items-center gap-1.5">
                    <Icon name="Users" size={12} />
                    <span>{t('spaces.teamCount', { count: space.members_count })}</span>
                  </div>
                )}
              </div>
            </a>
          ))}

          {filteredSpaces.length === 0 && (
            <div className="col-span-full py-16 text-center border border-dashed border-line rounded-lg">
              <div className="mb-4 text-fg-muted">
                <Icon name="Search" size={32} className="mx-auto" />
              </div>
              <p className="text-base font-semibold text-fg mb-1">{t('spaces.noMatches')}</p>
              <p className="text-fg-muted text-sm mb-4">{t('spaces.noMatchesDesc', { query: searchQuery })}</p>
              <button
                onClick={() => setSearchQuery("")}
                className="text-accent hover:underline text-sm font-medium min-h-11"
              >
                {t('spaces.clearSearch')}
              </button>
            </div>
          )}
        </div>
      )}

      <Modal
        id="create-space-modal"
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        title={t('spaces.createModalTitle')}
        initialLocale={initialLocale}
      >
        <form onSubmit={handleCreateSpace} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('spaces.modalNameLabel')}
            </label>
            <input
              type="text"
              value={newSpaceName}
              onChange={(e) => setNewSpaceName(e.target.value)}
              required
              className={inputClass}
              placeholder={t('spaces.modalNamePlaceholder')}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('spaces.modalDescLabel')}
            </label>
            <textarea
              value={newSpaceDescription}
              onChange={(e) => setNewSpaceDescription(e.target.value)}
              className="w-full bg-surface-2 border border-line rounded-md px-4 py-3 text-fg text-sm placeholder:text-fg-muted focus:border-accent transition-colors h-24 resize-none"
              placeholder={t('spaces.modalDescPlaceholder')}
            />
          </div>

          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={() => setShowCreateModal(false)}
              className="btn-secondary flex-1"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isCreating}
              className="btn-primary flex-1 disabled:opacity-60"
            >
              {isCreating ? t('spaces.deploying') : t('spaces.createButton')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        id="edit-space-modal"
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title={t('spaces.editSpace')}
        initialLocale={initialLocale}
      >
        <form onSubmit={handleUpdateSpace} className="space-y-5">
          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('spaces.modalNameLabel')}
            </label>
            <input
              type="text"
              value={editName}
              onChange={(e) => setEditName(e.target.value)}
              required
              className={inputClass}
              placeholder={t('spaces.modalNamePlaceholder')}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-fg-secondary mb-1.5">
              {t('spaces.modalDescLabel')}
            </label>
            <textarea
              value={editDescription}
              onChange={(e) => setEditDescription(e.target.value)}
              className="w-full bg-surface-2 border border-line rounded-md px-4 py-3 text-fg text-sm placeholder:text-fg-muted focus:border-accent transition-colors h-24 resize-none"
              placeholder={t('spaces.modalDescPlaceholder')}
            />
          </div>

          <div className="flex gap-3 justify-end pt-2">
            <button
              type="button"
              onClick={() => setShowEditModal(false)}
              className="btn-secondary flex-1"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={isUpdating}
              className="btn-primary flex-1 disabled:opacity-60"
            >
              {isUpdating ? t('spaces.updating') : t('common.save')}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        id="delete-space-modal"
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={t('spaces.confirmDeleteTitle')}
        initialLocale={initialLocale}
      >
        <div className="space-y-6">
          <div className="flex items-center gap-3 p-3 rounded-md bg-bad/5 border border-bad/10">
            <div className="w-10 h-10 rounded-md bg-bad/10 flex items-center justify-center text-bad shrink-0">
              <Icon name="AlertTriangle" size={20} />
            </div>
            <p className="text-sm text-fg-secondary leading-relaxed">
              {t('spaces.deleteConfirmDesc', { name: activeSpace?.name || '' })}
            </p>
          </div>

          <div className="flex gap-3 justify-end">
            <button
              type="button"
              onClick={() => setShowDeleteModal(false)}
              className="btn-secondary flex-1"
            >
              {t('common.cancel')}
            </button>
            <button
              onClick={handleDeleteSpace}
              disabled={isDeleting}
              className="flex-1 min-h-11 bg-bad text-white font-medium text-sm rounded-md transition-colors hover:opacity-90 disabled:opacity-50"
            >
              {isDeleting ? t('common.loading') : t('common.delete')}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function HierNode({ icon, label, value, color }: { icon: React.ReactNode; label: string; value: string; color: string }) {
  return (
    <div className="flex items-center gap-3 bg-surface-2 border border-line rounded-md p-3">
      <div className="w-8 h-8 rounded-md bg-surface-1 flex items-center justify-center text-fg-muted shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <p className="text-[10px] font-medium text-fg-muted uppercase tracking-wide mb-0.5 truncate">{label}</p>
        <p className={`font-semibold text-xs truncate ${color}`}>{value}</p>
      </div>
    </div>
  );
}
