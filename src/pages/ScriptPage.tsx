import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { marked } from "marked";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { useSettings } from "../contexts/SettingsContext";
import { decorateCodeBlocks } from "../utils/decorateCodeBlocks";

marked.setOptions({ gfm: true, breaks: true });

interface ScriptSection {
  id: string;
  title: string;
  level: 2 | 3 | 4;
}

export default function ScriptPage() {
  const { user, logout } = useAuth();
  const { settings, setTheme } = useSettings();
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scriptUrl, setScriptUrl] = useState<string | null>(null);

  const { renderedContent, sections } = useMemo(() => {
    if (!content) {
      return { renderedContent: "", sections: [] as ScriptSection[] };
    }

    const parser = new DOMParser();
    const parsed = parser.parseFromString(content, "text/html");
    const nextSections: ScriptSection[] = [];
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

  useEffect(() => {
    async function fetchMarkdown() {
      setLoading(true);
      setError(null);
      try {
        const { data } = supabase.storage
          .from("markdown")
          .getPublicUrl("security_patch.md");

        if (!data?.publicUrl) {
          throw new Error("자동 조치 가이드를 찾을 수 없습니다.");
        }

        const response = await fetch(data.publicUrl, { cache: "no-store" });
        if (!response.ok) {
          throw new Error("자동 조치 가이드를 불러오지 못했습니다.");
        }
        const raw = await response.text();
        const html = await marked.parse(raw);
        setContent(typeof html === "string" ? html : String(html));
        const { data: scriptData, error: scriptError } = await supabase.storage
          .from("scripts")
          .createSignedUrl("Security_Patch_3.12(rocky).php", 60 * 10, {
            download: "Security_Patch_3.12(rocky).php",
          });
        if (scriptError) {
          console.error("스크립트 다운로드 링크 생성 실패", scriptError);
          setScriptUrl(null);
        } else {
          setScriptUrl(scriptData?.signedUrl ?? null);
        }
      } catch (err) {
        console.error(err);
        setError("자동 조치 안내를 불러오지 못했습니다.");
        setScriptUrl(null);
      } finally {
        setLoading(false);
      }
    }

    fetchMarkdown();
  }, []);

  useEffect(() => {
    if (!renderedContent) return;
    const container = document.getElementById("scriptContent");
    decorateCodeBlocks(container);
  }, [renderedContent]);

  useEffect(() => {
    if (!renderedContent) return;
    const container = document.getElementById("scriptArticle");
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
      <header className="detail-header script-header">
        <div className="detail-header__title">
          <h1>자동 조치 스크립트 안내</h1>
          <p>Security_Patch_3.12(rocky).php 활용 가이드</p>
        </div>
        <div
          className="script-header__actions"
          role="navigation"
          aria-label="자동 조치 스크립트 바로가기"
        >
          <Link className="primary-btn primary-btn--ghost detail-back" to="/">
            홈
          </Link>
          <Link className="primary-btn primary-btn--ghost" to="/helper">
            취약점 조치 프로그램
          </Link>
          <button
            id="darkModeToggleScript"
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
          {user ? (
            <button type="button" className="link-btn" onClick={logout}>
              로그아웃
            </button>
          ) : (
            <Link className="link-btn" to="/login">
              로그인
            </Link>
          )}
        </div>
      </header>

      <main id="scriptContent" className="detail-main detail-main--docs" aria-live="polite">
        {loading && (
          <div className="detail-loading">
            <p>스크립트 안내 문서를 불러오는 중입니다...</p>
          </div>
        )}
        {error && <div className="detail-message is-error">{error}</div>}
        {!loading && !error && (
          <div className="detail-layout">
            <aside className="detail-sidebar">
              <section className="script-download script-download--stacked">
                <div className="script-download__info">
                  <span className="script-download__label">자동 조치 스크립트</span>
                  <span className="script-download__filename">Security_Patch_3.12(rocky).php</span>
                </div>
                {scriptUrl ? (
                  <a
                    className="primary-btn script-download__btn"
                    href={scriptUrl}
                    download="Security_Patch_3.12(rocky).php"
                    rel="noopener noreferrer"
                  >
                    다운로드
                  </a>
                ) : (
                  <button
                    type="button"
                    className="secondary-btn script-download__btn"
                    disabled
                  >
                    준비 중
                  </button>
                )}
              </section>
              {sections.length > 0 && (
                <nav className="detail-outline" aria-label="자동 조치 스크립트 문서 목차">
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
              id="scriptArticle"
              className="detail-article detail-article--rich"
              dangerouslySetInnerHTML={{ __html: renderedContent }}
            />
          </div>
        )}
      </main>

      <footer className="detail-footer">
        <small>© 2025 자동 조치 스크립트 · KISA 취약점 가이드 참고</small>
      </footer>
    </div>
  );
}
