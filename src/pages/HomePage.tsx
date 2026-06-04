import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { marked } from "marked";
import { useVulnerabilities } from "../hooks/useVulnerabilities";
import { useSettings } from "../contexts/SettingsContext";
import { useAuth } from "../contexts/AuthContext";
import type { Vulnerability } from "../types";
import { supabase } from "../lib/supabaseClient";
import { normalizeVulnerabilityContent } from "../utils/vulnerabilityOverrides";

interface Filters {
  severity: string;
  category: string;
  os: string;
  tag: string;
}

const defaultFilters: Filters = {
  severity: "",
  category: "",
  os: "",
  tag: "",
};

const HOME_STATE_KEY = "vulnguide:homeState";
const FAVORITES_FILTER_KEY = "vulnguide:showFavoritesOnly";

marked.setOptions({ gfm: true, breaks: true });

export default function HomePage() {
  const { user, logout } = useAuth();
  const {
    settings,
    toggleFavorite,
    pushSearchHistory,
    removeSearchHistory,
    clearSearchHistory,
    setTheme,
    setPageSize,
    recordRecentItem,
  } = useSettings();
  const { data, loading, error } = useVulnerabilities();

  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [searchTerm, setSearchTerm] = useState("");
  const [page, setPage] = useState(1);
  const [activeCode, setActiveCode] = useState<string | null>(null);
  const [showFavoritesOnly, setShowFavoritesOnly] = useState<boolean>(() => {
    const stored = sessionStorage.getItem(FAVORITES_FILTER_KEY);
    return stored === "true";
  });
  const [previewContent, setPreviewContent] = useState<string>("");
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState<boolean>(() => {
    if (typeof window === "undefined") return true;
    return window.innerWidth > 960;
  });

  const filtered = useMemo(() => {
    if (!data) return [];
    const favoritesSet = new Set(settings.favorites);
    return data.filter((item) => {
      const matchesSearch =
        !searchTerm ||
        [item.code, item.title, item.summary, ...(item.tags ?? [])]
          .filter(Boolean)
          .some((value) =>
            String(value).toLowerCase().includes(searchTerm.toLowerCase()),
          );
      const matchesSeverity =
        !filters.severity || item.severity === filters.severity;
      const matchesCategory =
        !filters.category || item.category === filters.category;
      const matchesFavorite =
        !showFavoritesOnly || favoritesSet.has(item.code);
      const matchesOs =
        !filters.os || (item.os ?? []).includes(filters.os);
      const matchesTag =
        !filters.tag || (item.tags ?? []).includes(filters.tag);
      return (
        matchesSearch &&
        matchesSeverity &&
        matchesCategory &&
        matchesOs &&
        matchesTag &&
        matchesFavorite
      );
    });
  }, [data, filters, searchTerm, settings.favorites, showFavoritesOnly]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / settings.pageSize));
  const currentItems = filtered.slice(
    (page - 1) * settings.pageSize,
    page * settings.pageSize,
  );

  useEffect(() => {
    if (!filtered.length) {
      setActiveCode(null);
      return;
    }
    if (!activeCode || !filtered.some((item) => item.code === activeCode)) {
      setActiveCode(filtered[0].code);
    }
  }, [filtered, activeCode]);

  useEffect(() => {
    setPage((prev) => Math.min(prev, totalPages));
  }, [totalPages]);

  useEffect(() => {
    const raw = sessionStorage.getItem(HOME_STATE_KEY);
    if (!raw) return;
    try {
      const stored = JSON.parse(raw);
      if (stored.filters) {
        setFilters({ ...defaultFilters, ...stored.filters });
      }
      if (typeof stored.searchTerm === "string") {
        setSearchTerm(stored.searchTerm);
      }
      if (typeof stored.page === "number") {
        setPage(stored.page);
      }
    } catch (error) {
      console.warn("홈 상태 로드 실패", error);
    }
  }, []);

  useEffect(() => {
    sessionStorage.setItem(HOME_STATE_KEY, JSON.stringify({ filters, searchTerm, page }));
  }, [filters, searchTerm, page]);

  useEffect(() => {
    sessionStorage.setItem(FAVORITES_FILTER_KEY, showFavoritesOnly ? "true" : "false");
  }, [showFavoritesOnly]);

  const activeVulnerability = useMemo(() => {
    if (!activeCode || !data) return null;
    return data.find((item) => item.code === activeCode) ?? null;
  }, [activeCode, data]);

  useEffect(() => {
    let cancelled = false;

    async function loadPreview(target: Vulnerability | null) {
      if (!target) {
        if (!cancelled) {
          setPreviewContent("");
          setPreviewError(null);
          setPreviewLoading(false);
        }
        return;
      }

      if (!target.markdown_path) {
        if (!cancelled) {
          setPreviewContent("<p>본문을 준비 중입니다.</p>");
          setPreviewError(null);
          setPreviewLoading(false);
        }
        return;
      }

      setPreviewLoading(true);
      setPreviewError(null);
      try {
        const { data: fileUrl } = supabase.storage
          .from("markdown")
          .getPublicUrl(target.markdown_path);

        if (!fileUrl?.publicUrl) {
          throw new Error("미리보기를 찾을 수 없습니다.");
        }

        const response = await fetch(fileUrl.publicUrl, { cache: "no-store" });
        if (!response.ok) {
          throw new Error("미리보기를 불러오지 못했습니다.");
        }

        const raw = await response.text();
        const html = await marked.parse(raw);

        const parser = new DOMParser();
        const parsed = parser.parseFromString(
          typeof html === "string" ? html : String(html),
          "text/html",
        );
        const previewDocument = document.implementation.createHTMLDocument("");
        const allowedTags = new Set(["P", "UL", "OL", "LI", "H2", "H3", "H4", "BLOCKQUOTE", "PRE"]);
        let charCount = 0;
        const charLimit = 800;

        Array.from(parsed.body.children).forEach((node) => {
          if (charCount >= charLimit) {
            return;
          }
          if (!allowedTags.has(node.tagName)) {
            return;
          }
          const clone = node.cloneNode(true) as HTMLElement;
          previewDocument.body.appendChild(clone);
          charCount += clone.textContent?.length ?? 0;
        });

        let content = previewDocument.body.innerHTML.trim();
        if (!content) {
          content = `<p>${target.summary}</p>`;
        }

        content = normalizeVulnerabilityContent(target.code, content);

        if (!cancelled) {
          setPreviewContent(content);
        }
      } catch (error) {
        console.error(error);
        if (!cancelled) {
          setPreviewContent("");
          setPreviewError("미리보기를 불러오지 못했습니다.");
        }
      } finally {
        if (!cancelled) {
          setPreviewLoading(false);
        }
      }
    }

    loadPreview(activeVulnerability);

    return () => {
      cancelled = true;
    };
  }, [activeVulnerability]);

  useEffect(() => {
    if (!previewContent) return;
    const container = document.getElementById("previewContent");
    if (!container) return;
    container.querySelectorAll("pre").forEach((block, index) => {
      block.setAttribute("tabindex", "0");
      block.setAttribute("role", "region");
      if (!block.getAttribute("aria-label")) {
        block.setAttribute("aria-label", `코드 블록 ${index + 1}`);
      }
    });
  }, [previewContent]);

  const uniqueValues = (items: Vulnerability[], field: "severity" | "category") =>
    Array.from(new Set(items.map((item) => item[field]).filter(Boolean))).sort();

  const osValues = useMemo(
    () =>
      Array.from(
        new Set(
          (data ?? []).flatMap((item) => item.os ?? []),
        ),
      ).sort(),
    [data],
  );

  const tagValues = useMemo(
    () =>
      Array.from(
        new Set(
          (data ?? []).flatMap((item) => item.tags ?? []),
        ),
      ).sort(),
    [data],
  );

  function getSeverityBadge(severity: string) {
    if (["상", "중", "하", "정보"].includes(severity)) {
      return `badge badge--${severity}`;
    }
    return "badge";
  }

  function getSeverityToneClass(severity: string) {
    switch (severity) {
      case "상":
        return "preview-pill--danger";
      case "중":
        return "preview-pill--warning";
      case "하":
        return "preview-pill--safe";
      case "정보":
        return "preview-pill--info";
      default:
        return "preview-pill--neutral";
    }
  }

  function handleSelect(item: Vulnerability) {
    setActiveCode(item.code);
    recordRecentItem(item.code);
  }

  return (
    <div className="app">
      <header className="app-header">
        <div className="app-header__title">
          <h1>취약점 조치 가이드</h1>
          <p>
            KISA 주요정보통신기반시설 취약점 명세 기반 Rocky Linux 9 조치 가이드
          </p>
        </div>
        <nav className="app-header__menu">
          <Link className="primary-btn" to="/">
            홈
          </Link>
          <Link className="primary-btn primary-btn--ghost" to="/script">
            자동 조치 스크립트
          </Link>
          <Link className="primary-btn primary-btn--ghost" to="/helper">
            취약점 조치 프로그램
          </Link>
        </nav>
        <div className="auth-actions">
          {user ? (
            <>
              <span className="auth-actions__user">
                {user.displayName ?? user.identifier}
              </span>
              <button type="button" className="link-btn" onClick={logout}>
                로그아웃
              </button>
            </>
          ) : (
            <>
              <Link className="link-btn" to="/login">
                로그인
              </Link>
              <Link className="link-btn" to="/register">
                회원가입
              </Link>
            </>
          )}
        </div>
        <button
          id="darkModeToggle"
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
      </header>

      <main className="home-main">
        <section className="search-section">
          <form
            id="searchForm"
            className="search-form"
            autoComplete="off"
            onSubmit={(event) => {
              event.preventDefault();
              if (!searchTerm.trim()) return;
              pushSearchHistory(searchTerm.trim());
              setPage(1);
            }}
          >
            <label className="visually-hidden" htmlFor="searchInput">
              검색어 입력
            </label>
            <input
              id="searchInput"
              type="search"
              placeholder="취약점 번호(U-01) 혹은 키워드(SSH, 비밀번호 등)를 입력하세요"
              value={searchTerm}
              onChange={(event) => {
                setSearchTerm(event.target.value);
                setPage(1);
              }}
            />
            <button type="submit" className="primary-btn">
              검색
            </button>
          </form>

          <div className="filter-row filter-row--primary">
            <div className="filter-group">
              <label htmlFor="severityFilter">중요도</label>
              <select
                id="severityFilter"
                value={filters.severity}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, severity: event.target.value }))
                }
              >
                <option value="">전체</option>
                {uniqueValues(data ?? [], "severity").map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="categoryFilter">카테고리</label>
              <select
                id="categoryFilter"
                value={filters.category}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, category: event.target.value }))
                }
              >
                <option value="">전체</option>
                {uniqueValues(data ?? [], "category").map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <button
            type="button"
            className="secondary-btn filter-toggle"
            aria-expanded={showAdvancedFilters}
            aria-controls="advancedFilters"
            onClick={() => setShowAdvancedFilters((prev) => !prev)}
          >
            {showAdvancedFilters ? "고급 필터 접기" : "고급 필터 펼치기"}
          </button>

          <div
            id="advancedFilters"
            className={`filter-row filter-row--advanced${showAdvancedFilters ? " is-open" : ""}`}
          >
            <div className="filter-group">
              <label htmlFor="osFilter">OS</label>
              <select
                id="osFilter"
                value={filters.os}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, os: event.target.value }))
                }
              >
                <option value="">전체</option>
                {osValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="tagFilter">태그</label>
              <select
                id="tagFilter"
                value={filters.tag}
                onChange={(event) =>
                  setFilters((prev) => ({ ...prev, tag: event.target.value }))
                }
              >
                <option value="">전체</option>
                {tagValues.map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </div>
            <div className="filter-group">
              <label htmlFor="pageSizeSelect">페이지당</label>
              <select
                id="pageSizeSelect"
                value={settings.pageSize}
                onChange={(event) => {
                  const next = Number(event.target.value);
                  setPageSize(next);
                  setPage(1);
                }}
              >
                {[10, 20, 30, 50].map((size) => (
                  <option key={size} value={size}>
                    {size}개
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="filter-row filter-row--secondary">
            <label className="favorites-toggle">
              <input
                type="checkbox"
                checked={showFavoritesOnly}
                onChange={(event) => {
                  setShowFavoritesOnly(event.target.checked);
                  setPage(1);
                }}
              />
              <span>즐겨찾기만 보기</span>
            </label>
          </div>

          <div className="chips-row__wrapper">
            <div id="searchHistory" className="chips-row" aria-live="polite">
              {settings.searchHistory.map((term) => (
                <div className="chip" key={term}>
                  <span
                    onClick={() => {
                      setSearchTerm(term);
                      setPage(1);
                    }}
                  >
                    {term}
                  </span>
                  <button
                    type="button"
                    className="chip__remove"
                    aria-label={`${term} 검색어 삭제`}
                    onClick={() => removeSearchHistory(term)}
                  >
                    ×
                  </button>
                </div>
              ))}
            </div>
            {settings.searchHistory.length > 0 && (
              <button
                id="clearHistoryBtn"
                className="link-btn"
                type="button"
                onClick={clearSearchHistory}
              >
                전체 삭제
              </button>
            )}
          </div>
        </section>

        <div className="workspace">
          <section className="results" aria-live="polite">
            <h2 className="visually-hidden">취약점 목록</h2>
          {loading && <p className="empty-state">취약점 정보를 불러오는 중입니다...</p>}
          {error && <p className="empty-state">{error}</p>}

          {!loading && !error && (
            <>
              {activeVulnerability && (
                <section className="mobile-active-preview" aria-label="선택된 취약점 요약">
                  <div className="mobile-active-preview__line">
                    <span className="preview-pill">{activeVulnerability.code}</span>
                    <span
                      className={`preview-pill preview-pill--severity ${getSeverityToneClass(
                        activeVulnerability.severity,
                      )}`}
                    >
                      중요도: {activeVulnerability.severity}
                    </span>
                  </div>
                  <h3 className="mobile-active-preview__title">{activeVulnerability.title}</h3>
                  <p className="mobile-active-preview__summary">{activeVulnerability.summary}</p>
                  <Link
                    to={`/detail/${activeVulnerability.code}`}
                    className="secondary-btn secondary-btn--link mobile-active-preview__cta"
                    onClick={() => handleSelect(activeVulnerability)}
                  >
                    상세 페이지 열기
                  </Link>
                </section>
              )}
              <div id="resultsContainer" className="results-grid">
                {currentItems.map((item) => {
                  const isFavorite = settings.favorites.includes(item.code);
                  const isActive = item.code === activeCode;
                  return (
                    <article
                      key={item.code}
                      className={`card${isActive ? " is-active" : ""}`}
                      onClick={() => handleSelect(item)}
                      onKeyDown={(event) => {
                        if (event.key === "Enter" || event.key === " ") {
                          event.preventDefault();
                          handleSelect(item);
                        }
                      }}
                      tabIndex={0}
                    >
                      <header className="card-header">
                        <div>
                          <span className="category-label">
                            {item.category} · {item.code}
                          </span>
                          <h3>{item.title}</h3>
                        </div>
                        <span className={getSeverityBadge(item.severity)}>
                          {item.severity}
                        </span>
                      </header>
                      <p>{item.summary}</p>
                      {(item.tags ?? []).length > 0 && (
                        <div className="tag-list">
                          {(item.tags ?? []).map((tag) => (
                            <span className="tag" key={tag}>
                              #{tag}
                            </span>
                          ))}
                        </div>
                      )}
                      <div className="card-actions">
                        <Link
                          to={`/detail/${item.code}`}
                          className="secondary-btn secondary-btn--link"
                          onClick={(event) => {
                            event.stopPropagation();
                            handleSelect(item);
                          }}
                        >
                          자세히 보기
                        </Link>
                        <button
                          type="button"
                          className={`favorite-btn${isFavorite ? " is-favorite" : ""}`}
                          aria-label={
                            isFavorite
                              ? `${item.code} 즐겨찾기 해제`
                              : `${item.code} 즐겨찾기 추가`
                          }
                          onClick={(event) => {
                            event.stopPropagation();
                            toggleFavorite(item.code);
                          }}
                        >
                          {isFavorite ? "★" : "☆"}
                        </button>
                      </div>
                    </article>
                  );
                })}
              </div>
              {filtered.length === 0 && (
                <p id="emptyState" className="empty-state">
                  조건에 맞는 결과가 없습니다.
                </p>
              )}
              {totalPages > 1 && (
                <div id="pagination" className="pagination">
                  {Array.from({ length: totalPages }, (_, index) => index + 1).map(
                    (pageNumber) => (
                      <button
                        key={pageNumber}
                        type="button"
                        className={`pagination__btn${
                          pageNumber === page ? " is-active" : ""
                        }`}
                        onClick={() => setPage(pageNumber)}
                      >
                        {pageNumber}
                      </button>
                    ),
                  )}
                </div>
              )}
            </>
          )}
          </section>

          <aside className="preview-panel">
          {activeVulnerability ? (
            <div className="preview-card">
              <header className="preview-card__header">
                <div className="preview-card__line">
                  <span className="preview-pill">{activeVulnerability.code}</span>
                  <span className="preview-pill preview-pill--outlined">
                    {activeVulnerability.category}
                  </span>
                </div>
                <div className="preview-card__line">
                  <span
                    className={`preview-pill preview-pill--severity ${getSeverityToneClass(
                      activeVulnerability.severity,
                    )}`}
                  >
                    중요도: {activeVulnerability.severity}
                  </span>
                  <span className="preview-pill preview-pill--soft">
                    OS: {(activeVulnerability.os ?? []).join(", ") || "지정 없음"}
                  </span>
                </div>
                <h2 className="preview-card__title">{activeVulnerability.title}</h2>
              </header>

              <div
                className="preview-content-wrapper preview-content-wrapper--expanded"
                tabIndex={0}
                role="region"
                aria-label={`${activeVulnerability.title} 미리보기`}
              >
                {previewLoading && (
                  <p className="preview-placeholder">미리보기를 불러오는 중입니다...</p>
                )}
                {previewError && <p className="preview-error">{previewError}</p>}
                {!previewLoading && !previewError && previewContent && (
                  <article
                    id="previewContent"
                    className="preview-content"
                    dangerouslySetInnerHTML={{ __html: previewContent }}
                  />
                )}
                {!previewLoading && !previewError && !previewContent && (
                  <p className="preview-placeholder">미리보기 내용을 준비 중입니다.</p>
                )}
              </div>
            </div>
          ) : (
            <div className="preview-placeholder preview-placeholder--empty">
              <p>왼쪽 목록에서 취약점을 선택해 주세요.</p>
            </div>
          )}

          <section className="favorites favorites--compact">
            <div className="sidebar-header">
              <h2>즐겨찾기 목록</h2>
            </div>
            <ul id="favoriteList" className="favorite-list">
              {settings.favorites.length === 0 && (
                <li className="favorite-empty">즐겨찾기가 없습니다.</li>
              )}
              {settings.favorites.map((code) => (
                <li key={code} className="favorite-item">
                  <button
                    type="button"
                    className="favorite-item__link"
                    onClick={() => {
                      setActiveCode(code);
                      recordRecentItem(code);
                    }}
                  >
                    {code}
                  </button>
                  <button
                    type="button"
                    aria-label={`${code} 즐겨찾기 삭제`}
                    onClick={() => toggleFavorite(code)}
                  >
                    삭제
                  </button>
                </li>
              ))}
            </ul>
          </section>
          </aside>
        </div>
      </main>
    </div>
  );
}
