# 개발 메모

## 현재 구현 상태 요약
- React + Vite 기반으로 Supabase Auth/Storage/DB와 연동한 취약점 조치 가이드 UI 구축.
- 취약점 목록/상세/자동 스크립트 페이지 구성, 로그인 후 즐겨찾기·검색 기록·테마·페이지 크기 저장 가능.
- Supabase Storage에 Markdown/PDF/스크립트 업로드 후 `vulnerabilities` 테이블에서 참조.
- Auth는 아이디 기반(내부적으로 가짜 이메일)으로 회원가입/로그인 처리 중.

## 요구 사항 메모
1. **비로그인 즐겨찾기**  
   - 페이지 새로고침 시 즐겨찾기 초기화.
2. **로그인 즐겨찾기**  
   - 새로고침 후에도 사용자별 즐겨찾기 유지.(Supabase `user_settings`)
3. **접근 제어**  
   - 로그인/회원가입 페이지가 먼저 나오고, 로그인 성공 시 원래 보려던 URL로 리다이렉트.
4. **검색 동작 확인**  
   - 페이지 번호와 무관하게 검색/필터가 동작하도록 보정.
5. **세부 페이지 기능**  
   - Markdown 코드 블록 복사 버튼 복구.
6. **내비게이션**  
   - 홈 버튼 포함 주요 링크가 모든 페이지에서 정상 동작하도록 확인.

## 데이터 관련 메모
- `vulnerabilities.json` → `vulnerabilities.transformed.json` (markdown_path 추가) 변환 스크립트 `scripts/transform.cjs` 작성 완료.
- Supabase SQL Editor에 JSON을 직접 넣어 업서트하는 CTE 쿼리 사용.
- Storage 버킷:
  - `markdown` (u01.md 등)
  - `pdfs` (KISA_vulnerability_guide.pdf 등)
  - `scripts` (Security_Patch_3.12(rocky).php, Environment_Setup.sh 등)

## 다음 작업 체크리스트
- [ ] 비로그인 즐겨찾기 로컬 저장 제거.
- [ ] 로그인 상태 없으면 ProtectedRoute로 `/login?redirect=...` 이동.
- [ ] 검색/필터 변경 시 페이지 번호 리셋 및 전체 데이터 대상 동작 확인.
- [ ] Detail/Script 페이지 코드 블록 복사 기능 복구.
- [ ] 홈 버튼 및 내비게이션 동작 검증.
- [ ] 위 수정 사항 반영 후 빌드/테스트.
