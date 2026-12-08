import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AlertTriangle, Calendar, Globe2, ImagePlus, Mail, RotateCcw, Save, ShieldCheck, Trash2, Upload } from "lucide-react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { api } from "../../../api";
import { getErrorMessage } from "../../../api/errors";
import { resolveAvatarUrl } from "../../../api/http/mapping";
import { useAuth } from "../../../contexts/AuthContext";
import { useToast } from "../../../contexts/ToastContext";
import { formatDateTime as formatLocalizedDateTime } from "../../../i18n/format";
import { validateAvatarFile } from "../auth/passwordUtils";
import {
  Avatar,
  Button,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  ErrorState,
  FormField,
  Input,
  LoadingState,
  RoleBadge,
  Select,
  StatusBadge,
} from "../../../shared/ui";

function isValidAvatarReference(value) {
  if (/^\/api\/v1\/avatars\/[A-Za-z0-9._-]+$/.test(value)) {
    return true;
  }
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function toFormState(profile) {
  return {
    fullName: profile?.fullName ?? "",
    phone: profile?.phone ?? "",
    avatarUrl: profile?.avatarUrl ?? "",
    preferredLanguage: profile?.preferredLanguage ?? "vi",
  };
}

export default function ProfilePage() {
  const { t, i18n } = useTranslation(["account", "common"]);
  const { user, updateUser } = useAuth();
  const { showToast } = useToast();
  const [profile, setProfile] = useState(user);
  const [form, setForm] = useState(() => toFormState(user));
  const [status, setStatus] = useState("loading");
  const [loadError, setLoadError] = useState("");
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef(null);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreviewUrl, setFilePreviewUrl] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [avatarStorageBlocker, setAvatarStorageBlocker] = useState("");
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [removeConfirmOpen, setRemoveConfirmOpen] = useState(false);
  const [removingAvatar, setRemovingAvatar] = useState(false);

  useEffect(() => {
    if (!selectedFile || typeof URL?.createObjectURL !== "function") {
      setFilePreviewUrl("");
      return undefined;
    }
    const objectUrl = URL.createObjectURL(selectedFile);
    setFilePreviewUrl(objectUrl);
    return () => {
      URL.revokeObjectURL?.(objectUrl);
    };
  }, [selectedFile]);

  const loadProfile = useCallback(async () => {
    setStatus("loading");
    setLoadError("");
    try {
      const me = await api.identity.me();
      setProfile(me);
      setForm(toFormState(me));
      updateUser(me);
      setStatus("success");
    } catch (error) {
      setLoadError(getErrorMessage(error, i18n.t("account:profile.loadError")));
      setStatus("error");
    }
  }, [i18n, updateUser]);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const initial = useMemo(() => toFormState(profile), [profile]);
  const isDirty =
    form.fullName !== initial.fullName ||
    form.phone !== initial.phone ||
    form.avatarUrl !== initial.avatarUrl ||
    form.preferredLanguage !== initial.preferredLanguage;

  const updateField = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: undefined }));
  };

  const resetChanges = () => {
    setForm(initial);
    setErrors({});
  };

  const validate = () => {
    const nextErrors = {};
    const name = form.fullName.trim();
    if (name.length < 2 || name.length > 100) {
      nextErrors.fullName = t("account:profile.errFullName");
    }
    const phone = form.phone.trim();
    if (phone && !/^[0-9+\-\s()]{8,20}$/.test(phone)) {
      nextErrors.phone = t("account:profile.errPhone");
    }
    const avatarUrl = form.avatarUrl.trim();
    if (avatarUrl) {
      if (avatarUrl.length > 500) {
        nextErrors.avatarUrl = t("account:profile.errAvatarTooLong");
      } else if (!isValidAvatarReference(avatarUrl)) {
        nextErrors.avatarUrl = t("account:profile.errAvatarProtocol");
      }
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submit = async (event) => {
    event.preventDefault();
    if (saving || !isDirty || !validate()) return;

    setSaving(true);
    try {
      const patch = {};
      if (form.fullName.trim() !== initial.fullName) {
        patch.fullName = form.fullName.trim();
      }
      if (form.phone.trim() !== (initial.phone ?? "")) {
        patch.phone = form.phone.trim() || null;
      }
      if (form.avatarUrl.trim() !== (initial.avatarUrl ?? "")) {
        patch.avatarUrl = form.avatarUrl.trim() || null;
      }
      if (form.preferredLanguage !== initial.preferredLanguage) {
        patch.preferredLanguage = form.preferredLanguage;
      }

      const updated = await api.identity.updateMe(patch);
      setProfile(updated);
      setForm(toFormState(updated));
      updateUser(updated);
      showToast(t("account:profile.saveSuccess"));
    } catch (error) {
      if (error?.details && typeof error.details === "object") {
        setErrors(error.details);
      }
      showToast(getErrorMessage(error, t("account:profile.saveError")), "error");
    } finally {
      setSaving(false);
    }
  };

  const clearSelectedFile = () => {
    setSelectedFile(null);
    setAvatarError("");
    setAvatarStorageBlocker("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleAvatarFileChange = async (event) => {
    const file = event.target.files?.[0];
    setAvatarError("");
    setAvatarStorageBlocker("");
    if (!file) {
      setSelectedFile(null);
      return;
    }
    const validationMessage = await validateAvatarFile(file);
    if (validationMessage) {
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setAvatarError(validationMessage);
      return;
    }
    setSelectedFile(file);
  };

  const handleUploadAvatar = async () => {
    if (!selectedFile || uploadingAvatar) return;
    setUploadingAvatar(true);
    setAvatarError("");
    setAvatarStorageBlocker("");
    try {
      const updated = await api.identity.uploadAvatar(selectedFile);
      setProfile(updated);
      setForm(toFormState(updated));
      updateUser(updated);
      clearSelectedFile();
      showToast(t("account:profile.uploadSuccess"));
    } catch (error) {
      const msg = getErrorMessage(error, t("account:profile.uploadError"));
      if (error?.code === "STORAGE_NOT_CONFIGURED") {
        setAvatarStorageBlocker(msg);
      } else {
        setAvatarError(msg);
      }
      showToast(msg, "error");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (removingAvatar) return;
    setRemovingAvatar(true);
    setAvatarError("");
    setAvatarStorageBlocker("");
    try {
      const updated =
        typeof api.identity.removeAvatar === "function"
          ? await api.identity.removeAvatar()
          : await api.identity.updateMe({ avatarUrl: null });
      setProfile(updated);
      setForm(toFormState(updated));
      updateUser(updated);
      clearSelectedFile();
      setRemoveConfirmOpen(false);
      showToast(t("account:profile.removeSuccess"));
    } catch (error) {
      showToast(getErrorMessage(error, t("account:profile.removeError")), "error");
    } finally {
      setRemovingAvatar(false);
    }
  };

  if (status === "loading") {
    return <LoadingState label={t("account:profile.loading")} />;
  }

  if (status === "error") {
    return <ErrorState message={loadError} onRetry={loadProfile} />;
  }

  const trimmedAvatarInput = form.avatarUrl.trim();
  const previewUrl =
    filePreviewUrl ||
    (isValidAvatarReference(trimmedAvatarInput)
      ? resolveAvatarUrl(trimmedAvatarInput)
      : null);

  return (
    <div className="platform-stack">
      <Card>
        <CardBody>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 18 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, minWidth: 0, flex: "1 1 220px", maxWidth: "100%" }}>
              <Avatar
                src={previewUrl}
                name={form.fullName || profile?.fullName}
                email={profile?.email}
                size="xl"
              />
              <div style={{ minWidth: 0, flex: 1 }}>
                <h2 style={{ margin: 0, fontSize: "1.4rem", overflowWrap: "anywhere" }}>
                  {form.fullName || profile?.fullName || t("common:app.brand")}
                </h2>
                <p
                  style={{
                    margin: "4px 0 8px",
                    color: "var(--cs-text-secondary)",
                    fontSize: "0.9rem",
                    overflowWrap: "anywhere",
                    wordBreak: "break-word",
                  }}
                >
                  {profile?.email}
                </p>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  <RoleBadge role={profile?.role} showApiCode />
                  <StatusBadge status={profile?.status || "active"} />
                  {profile?.authProvider === "GOOGLE" && (
                    <span className="ui-badge ui-badge--info">{t("account:profile.oauthBadge")}</span>
                  )}
                </div>
              </div>
            </div>

            <Button variant="outline" size="sm" to="/account/security" leftIcon={<ShieldCheck size={16} />}>
              {t("account:profile.securityLink")}
            </Button>
          </div>

          <div className="avatar-upload-box">
            <div className="avatar-upload-box__controls">
              <input
                ref={fileInputRef}
                id="profile-avatar-file"
                type="file"
                accept="image/jpeg,image/png,image/webp,.jpg,.jpeg,.png,.webp"
                className="sr-only"
                onChange={handleAvatarFileChange}
              />
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={uploadingAvatar || removingAvatar}
                onClick={() => fileInputRef.current?.click()}
                leftIcon={<ImagePlus size={15} aria-hidden="true" />}
              >
                {t("account:profile.chooseFile")}
              </Button>
              {selectedFile && (
                <>
                  <Button
                    type="button"
                    variant="primary"
                    size="sm"
                    loading={uploadingAvatar}
                    disabled={uploadingAvatar || removingAvatar}
                    onClick={handleUploadAvatar}
                    leftIcon={<Upload size={15} aria-hidden="true" />}
                  >
                    {uploadingAvatar ? t("account:profile.uploading") : t("account:profile.uploadFile")}
                  </Button>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={uploadingAvatar}
                    onClick={clearSelectedFile}
                  >
                    {t("common:app.cancel")}
                  </Button>
                </>
              )}
              {(profile?.avatarUrl || initial.avatarUrl) && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  disabled={uploadingAvatar || removingAvatar}
                  onClick={() => setRemoveConfirmOpen(true)}
                  leftIcon={<Trash2 size={15} aria-hidden="true" />}
                >
                  {t("account:profile.removeAvatar")}
                </Button>
              )}
            </div>

            <p className="avatar-upload-box__hint">
              {t("account:profile.avatarSectionHint")}
              {selectedFile
                ? ` ${i18n.resolvedLanguage?.startsWith("en") ? "Previewing:" : "Đang xem trước:"} ${selectedFile.name}`
                : ""}
            </p>

            {avatarError && (
              <div className="form-alert form-alert--error" role="alert">
                {avatarError}
              </div>
            )}

            {avatarStorageBlocker && (
              <div className="form-alert form-alert--warning" role="alert">
                <strong style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 4 }}>
                  <AlertTriangle size={16} aria-hidden="true" /> {t("account:profile.uploadError")}
                </strong>
                <span>{avatarStorageBlocker}</span>
              </div>
            )}
          </div>
        </CardBody>
      </Card>

      <Card>
        <CardHeader
          eyebrow={t("account:profile.title")}
          title={t("account:profile.title")}
          subtitle={t("account:profile.subtitle")}
        />

        <form className="stack-form" onSubmit={submit} noValidate>
          <div className="form-grid form-grid--two">
            <FormField label={t("account:profile.fullNameLabel")} htmlFor="profile-full-name" error={errors.fullName} required>
              <Input
                id="profile-full-name"
                name="fullName"
                value={form.fullName}
                onChange={updateField}
                invalid={Boolean(errors.fullName)}
                placeholder="Nguyễn Văn An"
              />
            </FormField>

            <FormField label={t("account:profile.phoneLabel")} htmlFor="profile-phone" error={errors.phone}>
              <Input
                id="profile-phone"
                name="phone"
                type="tel"
                value={form.phone}
                onChange={updateField}
                invalid={Boolean(errors.phone)}
                placeholder={t("account:profile.phonePlaceholder")}
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField
              label={t("account:profile.avatarUrlLabel")}
              htmlFor="profile-avatar-url"
              error={errors.avatarUrl}
              hint={t("account:profile.avatarUrlHint")}
            >
              <Input
                id="profile-avatar-url"
                name="avatarUrl"
                type="text"
                value={form.avatarUrl}
                onChange={updateField}
                invalid={Boolean(errors.avatarUrl)}
                placeholder="https://example.com/avatar.jpg"
              />
            </FormField>

            <FormField
              label={t("account:profile.preferredLanguageLabel")}
              htmlFor="profile-language"
            >
              <Select
                id="profile-language"
                name="preferredLanguage"
                value={form.preferredLanguage}
                onChange={updateField}
                options={[
                  { value: "vi", label: "Tiếng Việt (vi)" },
                  { value: "en", label: "English (en)" },
                ]}
              />
            </FormField>
          </div>

          <div className="form-grid form-grid--two">
            <FormField label={t("account:profile.emailLabel")} htmlFor="profile-email">
              <Input
                id="profile-email"
                value={profile?.email ?? ""}
                disabled
                leftIcon={<Mail size={16} />}
              />
            </FormField>

            <FormField label={t("account:profile.metaJoined")} htmlFor="profile-created-at">
              <Input
                id="profile-created-at"
                value={formatLocalizedDateTime(profile?.createdAt, i18n.language)}
                disabled
                leftIcon={<Calendar size={16} />}
              />
            </FormField>
          </div>

          {isDirty && (
            <div className="inline-notice inline-notice--warning" role="status">
              {t("common:app.save")}
            </div>
          )}

          <div className="ui-card__footer" style={{ borderTop: "1px solid var(--cs-border-subtle)", paddingTop: 16 }}>
            <Button
              variant="ghost"
              disabled={!isDirty || saving}
              onClick={resetChanges}
              leftIcon={<RotateCcw size={16} />}
            >
              {t("common:app.reset")}
            </Button>
            <Button
              type="submit"
              variant="primary"
              loading={saving}
              disabled={!isDirty || saving}
              leftIcon={<Save size={16} />}
            >
              {saving ? t("common:app.loading") : t("common:app.save")}
            </Button>
          </div>
        </form>
      </Card>

      <Card surface="ivory">
        <CardBody>
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", flexWrap: "wrap", gap: 12 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <Globe2 size={18} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />
              <span style={{ fontSize: "0.86rem", color: "var(--cs-text-secondary)" }}>
                {t("account:profile.metaUpdated")}: <strong>{formatLocalizedDateTime(profile?.updatedAt, i18n.language)}</strong>
              </span>
            </div>
            <Link className="text-link" to="/notifications">
              {t("common:nav.notifications")}
            </Link>
          </div>
        </CardBody>
      </Card>

      <ConfirmDialog
        open={removeConfirmOpen}
        onClose={() => !removingAvatar && setRemoveConfirmOpen(false)}
        onConfirm={handleRemoveAvatar}
        tone="accent"
        title={t("account:profile.removeConfirmTitle")}
        description={t("account:profile.removeConfirmDesc")}
        confirmLabel={t("account:profile.removeAvatar")}
        loading={removingAvatar}
      />
    </div>
  );
}
