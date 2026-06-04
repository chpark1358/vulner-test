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
    description: "프로그램 설치, 점검 실행, 결과 확인 방법을 단계별로 정리한 문서입니다.",
  },
  {
    label: "취약점 조치 안내서",
    filename: "Remediation_Guide.pdf",
    path: "Remediation_Guide.pdf",
    description: "탐지된 취약점의 조치 기준과 운영 시 주의사항을 설명합니다.",
  },
  {
    label: "취약점 조치 프로그램",
    filename: "RockySecHelper.exe",
    path: "RockySecHelper.exe",
    description: "취약점 점검/조치 기능을 실행하는 메인 프로그램 파일입니다.",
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
        const { data: objects, error: listError } = await supabase.storage
          .from(DOWNLOAD_BUCKET)
          .list("", { limit: 100 });

        if (listError) {
          throw listError;
        }

        const existingFiles = new Set((objects ?? []).map((object) => object.name));

        for (const item of downloadItems) {
          if (!existingFiles.has(item.path)) {
            failures.push(item.filename);
            continue;
          }

          const { data, error: signedError } = await supabase.storage
            .from(DOWNLOAD_BUCKET)
            .createSignedUrl(item.path, SIGNED_URL_TTL, {
              download: item.filename,
            });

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

      <main className="detail-main detail-main--helper" aria-live="polite">
        {loading && (
          <div className="detail-loading">
            <p>다운로드 링크를 불러오는 중입니다...</p>
          </div>
        )}
        {!loading && (
          <section className="helper-downloads" aria-label="프로그램 다운로드 목록">
            <header className="helper-downloads__header">
              <h2>다운로드 항목</h2>
              <p>링크는 생성 후 약 10분 동안 유효합니다.</p>
            </header>
            <div className="helper-downloads__grid">
              {downloadItems.map((item) => {
                const url = downloadUrls[item.filename];
                return (
                  <article key={item.filename} className="helper-download-card">
                    <div className="helper-download-card__meta">
                      <span className="helper-download-card__label">{item.label}</span>
                      <h3>{item.filename}</h3>
                      <p>{item.description}</p>
                    </div>
                    {url ? (
                      <a
                        className="primary-btn helper-download-card__btn"
                        href={url}
                        download={item.filename}
                        rel="noopener noreferrer"
                      >
                        다운로드
                      </a>
                    ) : (
                      <button
                        type="button"
                        className="secondary-btn helper-download-card__btn"
                        disabled
                      >
                        준비 중
                      </button>
                    )}
                  </article>
                );
              })}
            </div>
            {error && <div className="detail-message is-error">{error}</div>}
          </section>
        )}
      </main>

      <footer className="detail-footer">
        <small>© 2025 취약점 조치 가이드 · RockySecHelper 배포</small>
      </footer>
    </div>
  );
}
