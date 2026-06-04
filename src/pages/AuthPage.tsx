import type { FormEvent } from "react";
import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useAuth } from "../contexts/AuthContext";

interface AuthPageProps {
  mode: "login" | "register";
}

export default function AuthPage({ mode }: AuthPageProps) {
  const navigate = useNavigate();
  const { login, register, loading, user } = useAuth();
  const [searchParams] = useSearchParams();

  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [remember, setRemember] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [redirectTo, setRedirectTo] = useState("/");

  const isLogin = mode === "login";

  useEffect(() => {
    const stored = sessionStorage.getItem("vulnguide:postLoginRedirect");
    if (stored) {
      setRedirectTo(stored || "/");
      sessionStorage.removeItem("vulnguide:postLoginRedirect");
      return;
    }
    const param = searchParams.get("redirect");
    if (param && param.startsWith("/")) {
      setRedirectTo(param);
    } else {
      setRedirectTo("/");
    }
  }, [searchParams]);

  useEffect(() => {
    if (user) {
      navigate(redirectTo, { replace: true });
    }
  }, [user, navigate, redirectTo]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    try {
      if (isLogin) {
        await login(identifier, password, remember);
      } else {
        await register(identifier, password, displayName || undefined);
      }
      navigate(redirectTo, { replace: true });
    } catch (err: any) {
      console.error(err);
      const rawMessage = err?.message ?? "";
      if (isLogin && /Invalid login credentials/i.test(rawMessage)) {
        setError("아이디 또는 비밀번호가 올바르지 않습니다.");
      } else if (!isLogin && /Email signups are disabled/i.test(rawMessage)) {
        setError("현재 회원가입이 비활성화되어 있습니다. 관리자에게 문의해 주세요.");
      } else if (/Failed to fetch/i.test(rawMessage)) {
        setError("서버에 연결하지 못했습니다. 잠시 후 다시 시도해 주세요.");
      } else {
        setError(rawMessage || "요청 처리 중 오류가 발생했습니다.");
      }
    }
  }

  return (
    <div className="auth-page">
      <div className="auth-card">
        <header className="auth-card__header">
          <h1>{isLogin ? "취약점 조치 가이드 로그인" : "취약점 조치 가이드 회원가입"}</h1>
          <p>
            {isLogin
              ? "등록된 아이디와 비밀번호로 로그인하세요."
              : "보안 점검에 사용할 관리자 계정을 생성해 주세요."}
          </p>
        </header>

        <form className="auth-card__form" onSubmit={handleSubmit}>
          {error && <div className="auth-error">{error}</div>}

          <label className="auth-field">
            <span>아이디</span>
            <input
              type="text"
              required
              maxLength={32}
              title="영문, 숫자, '-', '_'만 입력할 수 있습니다."
              autoComplete="username"
              value={identifier}
              onChange={(event) =>
                setIdentifier(event.target.value.replace(/[^A-Za-z0-9_-]/g, ""))
              }
            />
          </label>

          {!isLogin && (
            <label className="auth-field">
              <span>표시 이름 (선택)</span>
              <input
                type="text"
                maxLength={100}
                autoComplete="nickname"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
              />
            </label>
          )}

          <label className="auth-field">
            <span>비밀번호</span>
            <input
              type="password"
              required
              minLength={8}
              autoComplete={isLogin ? "current-password" : "new-password"}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </label>

          {isLogin && (
            <label className="auth-checkbox">
              <input
                type="checkbox"
                checked={remember}
                onChange={(event) => setRemember(event.target.checked)}
              />
              <span>자동 로그인 유지</span>
            </label>
          )}

          <button type="submit" className="primary-btn auth-submit" disabled={loading}>
            {loading ? "처리 중..." : isLogin ? "로그인" : "회원가입"}
          </button>

          <div className="auth-switch">
            {isLogin ? (
              <>
                <span>아직 계정이 없으신가요?</span>
                <Link to={`/register?redirect=${encodeURIComponent(redirectTo)}`}>
                  회원가입
                </Link>
              </>
            ) : (
              <>
                <span>이미 계정이 있으신가요?</span>
                <Link to={`/login?redirect=${encodeURIComponent(redirectTo)}`}>
                  로그인
                </Link>
              </>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
