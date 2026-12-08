import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  ChevronDown,
  Clock3,
  Headset,
  Mail,
  Phone,
  ShieldCheck,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { api } from "../api";
import { getErrorMessage } from "../api/errors";
import { useAuth } from "../contexts/AuthContext";
import { usePublicSettings } from "../contexts/PublicSettingsContext";
import {
  getFaqCategoryLabel,
  FAQ_CATEGORY_OPTIONS,
} from "../features/platform/support/supportConfig";
import { ROLES } from "../shared/auth/rbac";
import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  ErrorState,
  LoadingState,
  SearchInput,
  Tabs,
} from "../shared/ui";

export default function HelpCenterPage() {
  const { t, i18n } = useTranslation(["support", "common"]);
  const isEn = i18n.resolvedLanguage?.startsWith("en");
  const [faqs, setFaqs] = useState([]);
  const [contents, setContents] = useState([]);
  const [status, setStatus] = useState("loading");
  const [error, setError] = useState("");
  const [selectedCategory, setSelectedCategory] = useState("all");
  const [searchDraft, setSearchDraft] = useState("");
  const [openFaqId, setOpenFaqId] = useState(null);

  const { isAuthenticated, role } = useAuth();
  const { settings } = usePublicSettings();

  const loadHelpCenter = useCallback(async () => {
    setStatus("loading");
    setError("");
    try {
      const [faqRes, contentRes] = await Promise.all([
        api.content.listPublicFaqs(),
        api.content.listPublicContents(),
      ]);
      const faqList = faqRes?.data ?? [];
      setFaqs(faqList);
      setContents(contentRes?.data ?? []);
      if (faqList[0]?.id) setOpenFaqId(faqList[0].id);
      setStatus("success");
    } catch (loadError) {
      setError(getErrorMessage(loadError, "Không thể tải nội dung Trung tâm trợ giúp."));
      setStatus("error");
    }
  }, []);

  useEffect(() => {
    loadHelpCenter();
  }, [loadHelpCenter]);

  const filteredFaqs = useMemo(() => {
    const query = searchDraft.trim().toLowerCase();
    return faqs.filter((item) => {
      if (selectedCategory !== "all" && item.category !== selectedCategory) return false;
      if (query && !`${item.question} ${item.answer}`.toLowerCase().includes(query)) return false;
      return true;
    });
  }, [faqs, searchDraft, selectedCategory]);

  const categoryTabs = useMemo(
    () => [
      { value: "all", label: t("common:app.all"), count: faqs.length },
      ...FAQ_CATEGORY_OPTIONS.map((cat) => ({
        value: cat.value,
        label: getFaqCategoryLabel(cat.value, i18n.language),
        count: faqs.filter((f) => f.category === cat.value).length,
      })).filter((tab) => tab.count > 0),
    ],
    [faqs, i18n.language, t],
  );

  const supportDestination = !isAuthenticated
    ? { to: "/login", state: { from: "/account/support" }, label: isEn ? "Sign in for support" : "Đăng nhập để gửi yêu cầu hỗ trợ" }
    : role === ROLES.CUSTOMER
      ? { to: "/account/support", label: t("support:helpCenter.contactSupport") }
      : role === ROLES.ADMIN
        ? { to: "/admin/support", label: t("support:queue.title") }
        : { to: "/support", label: t("support:liveChat.staffQueueBtn") };

  return (
    <div className="page page--soft account-page">
      <section className="account-page__hero">
        <div className="container account-page__hero-row">
          <div>
            <span className="eyebrow eyebrow--light">{t("support:helpCenter.eyebrow")}</span>
            <h1>{t("support:helpCenter.title")}</h1>
            <p>{t("support:helpCenter.subtitle")}</p>
          </div>
          <Button
            variant="accent"
            size="md"
            to={supportDestination.to}
            state={supportDestination.state}
            leftIcon={<Headset size={17} />}
          >
            {supportDestination.label}
          </Button>
        </div>
      </section>

      <section className="section account-page__content">
        <div className="container platform-stack" style={{ gap: 28 }}>
          {status === "loading" && <LoadingState label={t("common:app.loading")} />}
          {status === "error" && <ErrorState message={error} onRetry={loadHelpCenter} />}

          {status === "success" && (
            <>
              <Card>
                <CardHeader
                  eyebrow="FAQ"
                  title={isEn ? "Frequently Asked Questions" : "Câu hỏi thường gặp"}
                  subtitle={t("support:helpCenter.subtitle")}
                />
                <CardBody>
                  <div className="platform-stack" style={{ gap: 16 }}>
                    <div className="filter-bar">
                      <div className="filter-bar__search">
                        <SearchInput
                          aria-label={t("support:helpCenter.searchPlaceholder")}
                          placeholder={t("support:helpCenter.searchPlaceholder")}
                          value={searchDraft}
                          onChange={(e) => setSearchDraft(e.target.value)}
                          onClear={() => setSearchDraft("")}
                        />
                      </div>
                    </div>

                    <Tabs
                      items={categoryTabs}
                      value={selectedCategory}
                      onChange={setSelectedCategory}
                      ariaLabel={t("support:helpCenter.allCategories")}
                    />

                    {filteredFaqs.length === 0 ? (
                      <EmptyState
                        title={t("support:helpCenter.emptyTitle")}
                        message={t("support:helpCenter.emptyDesc")}
                      />
                    ) : (
                      <div className="faq-list">
                        {filteredFaqs.map((faq) => {
                          const expanded = openFaqId === faq.id;
                          const catLabel = getFaqCategoryLabel(faq.category, i18n.language);
                          return (
                            <article key={faq.id} className="faq-item">
                              <button
                                type="button"
                                className="faq-item__trigger"
                                aria-expanded={expanded}
                                onClick={() => setOpenFaqId(expanded ? null : faq.id)}
                              >
                                <span className="faq-item__head">
                                  <Badge tone="navy">{catLabel}</Badge>
                                  <strong>{faq.question}</strong>
                                </span>
                                <ChevronDown
                                  size={18}
                                  className={`faq-item__chevron${expanded ? " faq-item__chevron--open" : ""}`}
                                  aria-hidden="true"
                                />
                              </button>
                              {expanded && (
                                <div className="faq-item__answer">
                                  <p>{faq.answer}</p>
                                </div>
                              )}
                            </article>
                          );
                        })}
                      </div>
                    )}
                  </div>
                </CardBody>
              </Card>

              <div className="platform-stack" style={{ gap: 16 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                  <BookOpen size={20} style={{ color: "var(--cs-navy-800)" }} aria-hidden="true" />
                  <div>
                    <h2 style={{ margin: 0, fontSize: "1.35rem" }}>{t("support:helpCenter.policiesTitle")}</h2>
                    <p style={{ margin: "2px 0 0", color: "var(--cs-text-secondary)", fontSize: "0.9rem" }}>
                      {settings.hotelName || "CloudStay Hotel"}
                    </p>
                  </div>
                </div>

                {contents.length === 0 ? (
                  <EmptyState title={t("common:app.noData")} />
                ) : (
                  <div className="platform-grid-2">
                    {contents.map((item) => (
                      <Card key={item.id}>
                        <CardBody>
                          <div className="platform-stack" style={{ gap: 8 }}>
                            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                              <Badge tone={item.contentType === "POLICY" ? "navy" : "gold"}>
                                {item.contentType === "POLICY" ? (isEn ? "Policy" : "Chính sách") : (isEn ? "Guide" : "Hướng dẫn")}
                              </Badge>
                            </div>
                            <h3 style={{ margin: 0, fontSize: "1.1rem", color: "var(--cs-navy-950)" }}>
                              {item.title}
                            </h3>
                            {item.summary && (
                              <p style={{ margin: 0, fontSize: "0.86rem", color: "var(--cs-text-secondary)", fontWeight: 600 }}>
                                {item.summary}
                              </p>
                            )}
                            <p style={{ margin: 0, fontSize: "0.9rem", lineHeight: 1.6, whiteSpace: "pre-wrap" }}>
                              {item.body}
                            </p>
                          </div>
                        </CardBody>
                      </Card>
                    ))}
                  </div>
                )}
              </div>

              <Card surface="ivory">
                <CardBody>
                  <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 18 }}>
                    <div className="platform-stack" style={{ gap: 6 }}>
                      <strong style={{ fontSize: "1.05rem", color: "var(--cs-navy-950)", display: "flex", alignItems: "center", gap: 8 }}>
                        <ShieldCheck size={18} /> {t("support:helpCenter.hotelInfoTitle")}
                      </strong>
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 16, fontSize: "0.86rem", color: "var(--cs-text-secondary)" }}>
                        <span><Phone size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {settings.contactHotline}</span>
                        <span><Mail size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {settings.contactEmail}</span>
                        <span><Clock3 size={14} style={{ display: "inline", verticalAlign: "middle" }} /> {t("support:helpCenter.supportHours")}: {settings.supportHours}</span>
                      </div>
                    </div>
                    <Button
                      variant="primary"
                      to={supportDestination.to}
                      state={supportDestination.state}
                      leftIcon={<Headset size={16} />}
                    >
                      {supportDestination.label}
                    </Button>
                  </div>
                </CardBody>
              </Card>
            </>
          )}
        </div>
      </section>
    </div>
  );
}
