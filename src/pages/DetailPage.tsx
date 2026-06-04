import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { marked } from "marked";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { useSettings } from "../contexts/SettingsContext";
import type { Vulnerability } from "../types";
import { decorateCodeBlocks } from "../utils/decorateCodeBlocks";
import { applyVulnerabilityOverride, normalizeVulnerabilityContent } from "../utils/vulnerabilityOverrides";

marked.setOptions({ gfm: true, breaks: true });

interface DocSection {
  id: string;
  title: string;
  level: 2 | 3 | 4;
}

export default function DetailPage() {
  const { code } = useParams<{ code: string }>();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { settings, setTheme } = useSettings();
  const [vulnerability, setVulnerability] = useState<Vulnerability | null>(null);
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const { renderedContent, sections } = useMemo(() => {
    if (!content) {
      return { renderedContent: "", sections: [] as DocSection[] };
    }

    const parser = new DOMParser();
    const parsed = parser.parseFromString(content, "text/html");
    const nextSections: DocSection[] = [];
    const usedIds = new Set<string>();

    const headings = Array.from(
      parsed.body.querySelectorAll("h2, h3, h4"),
    ) as HTMLHeadingElement[];

    headings.forEach((heading, index) => {
      const title = heading.textContent?.trim();
      if (!title) return;

      const level = Number(heading.tagName.replace("H", "")) as 2 | 3 | 4;
      const base = title
        .toLowerCase()
        .replace(/\s+/g, "-")
        .replace(/[^\w가-힣-]+/g, "")
        .replace(/-{2,}/g, "-")
        .replace(/^-|-$/g, "") || `section-${index + 1}`;

      let id = base;
      let duplicate = 2;
      while (usedIds.has(id)) {
        id = `${base}-${duplicate}`;
        duplicate += 1;
      }

      usedIds.add(id);
      heading.id = id;
      nextSections.push({ id, title, level });
    });

    return {
      renderedContent: parsed.body.innerHTML,
      sections: nextSections,
    };
  }, [content]);

  const getSeverityBadge = (severity: string) => {
    if (["상", "중", "하", "정보"].includes(severity)) {
      return `badge badge--${severity}`;
    }
    return "badge";
  };

  const formatDate = (value: string | null) => {
    if (!value) return "-";
    try {
      return new Date(value).toLocaleDateString("ko-KR");
    } catch (error) {
      console.warn("날짜 파싱 실패", error);
      return value;
    }
  };

  useEffect(() => {
    if (!code) {
      setError("코드가 전달되지 않았습니다.");
      return;
    }

    async function fetchDetail() {
      setLoading(true);
      setError(null);
      try {
        const { data, error: fetchError } = await supabase
          .from("vulnerabilities")
          .select("*")
          .eq("code", code)
          .maybeSingle();

        if (fetchError) {
          throw fetchError;
        }

        const typed = data as Vulnerability | null;
        if (!typed) {
          setError(`${code} 코드의 취약점 정보를 찾을 수 없습니다.`);
          setVulnerability(null);
          setContent("");
          return;
        }

        const originalSummary = typed.summary;
        const normalized = applyVulnerabilityOverride(typed);
        setVulnerability(normalized);

        if (normalized.markdown_path) {
          const { data: fileUrl } = supabase.storage
            .from("markdown")
            .getPublicUrl(normalized.markdown_path);

          if (fileUrl?.publicUrl) {
            const response = await fetch(fileUrl.publicUrl, { cache: "no-store" });
            const raw = await response.text();
            const html = await marked.parse(raw);
            const parser = new DOMParser();
            const parsed = parser.parseFromString(
              typeof html === "string" ? html : String(html),
              "text/html",
            );
            const normalizedHtml = normalizeVulnerabilityContent(
              normalized.code,
              parsed.body.innerHTML,
            );
            if (normalizedHtml !== parsed.body.innerHTML) {
              parsed.body.innerHTML = normalizedHtml;
            }
            const firstHeading = parsed.body.querySelector("h1, h2");
            if (firstHeading) {
              firstHeading.remove();
            }
            const summaryParagraph = parsed.body.querySelector("p");
            if (summaryParagraph && summaryParagraph.textContent) {
              const paragraphText = summaryParagraph.textContent.trim();
              if (
                paragraphText === originalSummary.trim() ||
                paragraphText === normalized.summary.trim()
              ) {
                summaryParagraph.remove();
              }
            }
            const sanitized = parsed.body.innerHTML.trim();
            setContent(sanitized || "<p>본문을 준비 중입니다.</p>");
            return;
          }
        }

        setContent("<p>본문을 준비 중입니다.</p>");
      } catch (err) {
        console.error(err);
        setError("취약점 상세 정보를 불러오지 못했습니다.");
      } finally {
        setLoading(false);
      }
    }

    fetchDetail();
  }, [code]);

  useEffect(() => {
    if (!renderedContent) return;
    const container = document.getElementById("detailContent");
    decorateCodeBlocks(container);
  }, [renderedContent]);

  useEffect(() => {
    if (!renderedContent) return;
    const container = document.getElementById("detailArticle");
    if (!container) return;
    container.querySelectorAll("pre").forEach((block, index) => {
      block.setAttribute("tabindex", "0");
      block.setAttribute("role", "region");
      if (!block.getAttribute("aria-label")) {
        block.setAttribute("aria-label", `코드 블록 ${index + 1}`);
      }
    });
  }, [renderedContent]);

  return (
    <div className="detail-wrapper">
      <header className="detail-header detail-header--stacked">
        <div className="detail-header__title">
          <h1 id="detailTitle">
            {vulnerability ? `[${vulnerability.code}] ${vulnerability.title}` : "취약점 상세 보기"}
          </h1>
          <p id="detailSubtitle">
            {vulnerability?.summary ?? "취약점 명세와 조치 방법을 확인하세요."}
          </p>
        </div>
        <nav className="detail-header__actions">
          <button
            id="darkModeToggleDetail"
            type="button"
            className="toggle-btn"
            aria-label="다크 모드 전환"
            onClick={() => setTheme(settings.theme === "dark" ? "light" : "dark")}
          >
            <span className="toggle-btn__icon" aria-hidden="true">
              {settings.theme === "dark" ? "🌞" : "🌙"}
            </span>
            <span className="toggle-btn__label">
              {settings.theme === "dark" ? "라이트 모드" : "다크 모드"}
            </span>
          </button>
          <Link className="primary-btn detail-back" to="/">
            홈
          </Link>
          <Link className="primary-btn primary-btn--ghost detail-back" to="/script">
            자동 조치 스크립트
          </Link>
          <Link className="primary-btn primary-btn--ghost detail-back" to="/helper">
            취약점 조치 프로그램
          </Link>
          {user ? (
            <button type="button" className="link-btn" onClick={logout}>
              로그아웃
            </button>
          ) : (
            <Link className="link-btn" to="/login">
              로그인
            </Link>
          )}
        </nav>
      </header>

      <main id="detailContent" className="detail-main" aria-live="polite">
        {loading && (
          <div className="detail-loading">
            <p>취약점 정보를 불러오는 중입니다...</p>
          </div>
        )}
        {error && <div className="detail-message is-error">{error}</div>}
        {!loading && !error && vulnerability && (
          <div className="detail-layout">
            <aside className="detail-sidebar">
              <section className="detail-meta-card">
                <div className="detail-meta-card__badges">
                  <span className="detail-meta-card__code">{vulnerability.code}</span>
                  <span className={getSeverityBadge(vulnerability.severity)}>
                    {vulnerability.severity}
                  </span>
                </div>
                <dl className="detail-meta-card__info">
                  <div>
                    <dt>카테고리</dt>
                    <dd>{vulnerability.category}</dd>
                  </div>
                  <div>
                    <dt>OS</dt>
                    <dd>{(vulnerability.os ?? []).join(", ") || "지정 없음"}</dd>
                  </div>
                  <div>
                    <dt>최종 업데이트</dt>
                    <dd>{formatDate(vulnerability.updated_at ?? null)}</dd>
                  </div>
                </dl>
                {(vulnerability.tags ?? []).length > 0 && (
                  <div className="detail-meta-card__tags">
                    {(vulnerability.tags ?? []).map((tag) => (
                      <span key={tag} className="tag">
                        #{tag}
                      </span>
                    ))}
                  </div>
                )}
              </section>
              {sections.length > 0 && (
                <nav className="detail-outline" aria-label="상세 문서 목차">
                  <h2>문서 목차</h2>
                  <ol>
                    {sections.map((section) => (
                      <li key={section.id} className={`is-level-${section.level}`}>
                        <a href={`#${section.id}`}>{section.title}</a>
                      </li>
                    ))}
                  </ol>
                </nav>
              )}
            </aside>
            <article
              id="detailArticle"
              className="detail-article detail-article--rich"
              dangerouslySetInnerHTML={{ __html: renderedContent }}
            />
          </div>
        )}
      </main>

      <footer className="detail-footer">
        <button type="button" className="secondary-btn" onClick={() => navigate(-1)}>
          이전으로
        </button>
        <small>© 2025 취약점 조치 가이드 · KISA 취약점 가이드 기반</small>
      </footer>
    </div>
  );
}
