import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabaseClient";
import { useAuth } from "../contexts/AuthContext";
import { useSettings } from "../contexts/SettingsContext";

const DOWNLOAD_BUCKET = "scripts";
const SIGNED_URL_TTL = 60 * 10;

const downloadItems = [
  {
    label: "사용법 가이드",
    filename: "RockySecHelper_UserGuide.pdf",
    path: "RockySecHelper_UserGuide.pdf",
  },
  {
    label: "취약점 조치 안내서",
    filename: "Remediation_Guide.pdf",
    path: "Remediation_Guide.pdf",
  },
  {
    label: "취약점 조치 프로그램",
    filename: "RockySecHelper.exe",
    path: "RockySecHelper.exe",
  },
];

export default function HelperPage() {
  const { user, logout } = useAuth();
  const { settings, setTheme } = useSettings();
  const [downloadUrls, setDownloadUrls] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let mounted = true;

    async function fetchDownloads() {
      setLoading(true);
      setError(null);
      try {
        const nextUrls: Record<string, string> = {};
        const failures: string[] = [];

        for (const item of downloadItems) {
          const { data, error: signedError } = await supabase.storage
            .from(DOWNLOAD_BUCKET)
            .createSignedUrl(item.path, SIGNED_URL_TTL);

          if (signedError || !data?.signedUrl) {
            failures.push(item.filename);
            continue;
          }

          nextUrls[item.filename] = data.signedUrl;
        }

        if (!mounted) return;
        setDownloadUrls(nextUrls);
        if (failures.length > 0) {
          setError("일부 다운로드 링크를 준비하지 못했습니다.");
        }
      } catch (err) {
        console.error(err);
        if (mounted) {
          setError("다운로드 링크를 불러오지 못했습니다.");
        }
      } finally {
        if (mounted) {
          setLoading(false);
        }
      }
    }

    fetchDownloads();

    return () => {
      mounted = false;
    };
  }, []);

  return (
    <div className="detail-wrapper">
      <header className="detail-header script-header">
        <div className="detail-header__title">
          <h1>취약점 조치 프로그램</h1>
          <p>RockySecHelper 프로그램과 사용법 가이드를 다운로드하세요.</p>
        </div>
        <div
          className="script-header__actions"
          role="navigation"
          aria-label="취약점 조치 프로그램 바로가기"
        >
          <Link className="primary-btn primary-btn--ghost detail-back" to="/">
            홈
          </Link>
          <Link className="primary-btn primary-btn--ghost" to="/script">
            자동 조치 스크립트
          </Link>
          <button
            id="darkModeToggleHelper"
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

      <main className="detail-main" aria-live="polite">
        {loading && (
          <div className="detail-loading">
            <p>다운로드 링크를 불러오는 중입니다...</p>
          </div>
        )}
        {!loading && (
          <>
            {downloadItems.map((item) => {
              const url = downloadUrls[item.filename];
              return (
                <div key={item.filename} className="script-download">
                  <div className="script-download__info">
                    <span className="script-download__label">{item.label}</span>
                    <span className="script-download__filename">{item.filename}</span>
                  </div>
                  {url ? (
                    <a
                      className="primary-btn script-download__btn"
                      href={url}
                      download={item.filename}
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
              );
            })}
            {error && <div className="detail-message is-error">{error}</div>}
          </>
        )}
      </main>

      <footer className="detail-footer">
        <small>© 2025 취약점 조치 가이드 · RockySecHelper 배포</small>
      </footer>
    </div>
  );
}
