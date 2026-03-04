import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { marked } from "marked";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { useSettings } from "../contexts/SettingsContext";
import { decorateCodeBlocks } from "../utils/decorateCodeBlocks";

marked.setOptions({ gfm: true, breaks: true });

export default function ScriptPage() {
  const { user, logout } = useAuth();
  const { settings, setTheme } = useSettings();
  const [content, setContent] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [scriptUrl, setScriptUrl] = useState<string | null>(null);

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
          .createSignedUrl("Security_Patch_3.12(rocky).php", 60 * 10);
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
    if (!content) return;
    const container = document.getElementById("scriptContent");
    decorateCodeBlocks(container);
  }, [content]);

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

      <main id="scriptContent" className="detail-main" aria-live="polite">
        {loading && (
          <div className="detail-loading">
            <p>스크립트 안내 문서를 불러오는 중입니다...</p>
          </div>
        )}
        {error && <div className="detail-message is-error">{error}</div>}
        {!loading && !error && (
          <>
            <div className="script-download">
              <div className="script-download__info">
                <span className="script-download__label">자동 조치 스크립트</span>
                <span className="script-download__filename">Security_Patch_3.12(rocky).php</span>
              </div>
              {scriptUrl ? (
                <a
                  className="primary-btn script-download__btn"
                  href={scriptUrl}
                  download="Security_Patch_3.12(rocky).php"
                  target="_blank"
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
            </div>
            <article
              className="detail-article"
              dangerouslySetInnerHTML={{ __html: content }}
            />
          </>
        )}
      </main>

      <footer className="detail-footer">
        <small>© 2025 자동 조치 스크립트 · KISA 취약점 가이드 참고</small>
      </footer>
    </div>
  );
}
