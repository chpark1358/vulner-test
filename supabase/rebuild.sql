create table if not exists public.vulnerabilities (
  code text primary key,
  title text not null,
  category text not null,
  severity text not null,
  summary text not null,
  os text[],
  tags text[],
  markdown_path text not null,
  updated_at timestamptz,
  source_pdf text,
  source_markdown text,
  created_at timestamptz not null default now()
);

create index if not exists vulnerabilities_category_idx on public.vulnerabilities (category);
create index if not exists vulnerabilities_severity_idx on public.vulnerabilities (severity);
create index if not exists vulnerabilities_os_gin_idx on public.vulnerabilities using gin (os);
create index if not exists vulnerabilities_tags_gin_idx on public.vulnerabilities using gin (tags);

alter table public.vulnerabilities enable row level security;

drop policy if exists "vulnerabilities_select_public" on public.vulnerabilities;
create policy "vulnerabilities_select_public"
on public.vulnerabilities
for select
to anon, authenticated
using (true);

grant select on public.vulnerabilities to anon, authenticated;

create table if not exists public.user_settings (
  user_id uuid primary key references auth.users(id) on delete cascade,
  theme text not null default 'light' check (theme in ('light', 'dark')),
  page_size integer not null default 10 check (page_size between 1 and 100),
  favorites text[] not null default '{}',
  search_history text[] not null default '{}',
  recent_items text[] not null default '{}',
  updated_at timestamptz not null default now()
);

alter table public.user_settings enable row level security;

drop policy if exists "user_settings_select_own" on public.user_settings;
create policy "user_settings_select_own"
on public.user_settings
for select
to authenticated
using ((select auth.uid()) = user_id);

drop policy if exists "user_settings_insert_own" on public.user_settings;
create policy "user_settings_insert_own"
on public.user_settings
for insert
to authenticated
with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_update_own" on public.user_settings;
create policy "user_settings_update_own"
on public.user_settings
for update
to authenticated
using ((select auth.uid()) = user_id)
with check ((select auth.uid()) = user_id);

drop policy if exists "user_settings_delete_own" on public.user_settings;
create policy "user_settings_delete_own"
on public.user_settings
for delete
to authenticated
using ((select auth.uid()) = user_id);

grant select, insert, update, delete on public.user_settings to authenticated;

insert into storage.buckets (id, name, public)
values
  ('markdown', 'markdown', true),
  ('pdfs', 'pdfs', true),
  ('scripts', 'scripts', false)
on conflict (id) do update set
  public = excluded.public;

drop policy if exists "markdown_read_public" on storage.objects;
create policy "markdown_read_public"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'markdown');

drop policy if exists "pdfs_read_public" on storage.objects;
create policy "pdfs_read_public"
on storage.objects
for select
to anon, authenticated
using (bucket_id = 'pdfs');

drop policy if exists "scripts_read_authenticated" on storage.objects;
create policy "scripts_read_authenticated"
on storage.objects
for select
to authenticated
using (bucket_id = 'scripts');

truncate table public.vulnerabilities;

insert into public.vulnerabilities (
  code,
  title,
  category,
  severity,
  summary,
  os,
  tags,
  markdown_path,
  updated_at,
  source_pdf,
  source_markdown
)
values
('U-01', 'root 계정 원격접속 제한', '계정관리', '상', 'root 계정으로 원격 로그인이 허용되어 있을 경우, 공격자가 root 계정의 패스워드만 획득하면 시스템의 모든 권한을 얻을 수 있습니다.', array['UNIX/Linux']::text[], array['root', '계정', '원격접속']::text[], 'u01.md', null, 'KISA_vulnerability_guide.pdf', 'u01.md'),
('U-02', '패스워드 복잡성 설정', '계정관리', '상', '약한 패스워드 정책으로 인해 사전 공격(Dictionary Attack), 무차별 대입 공격(Brute Force Attack) 등에 취약할 수 있습니다.', array['UNIX/Linux']::text[], array['패스워드', '복잡성']::text[], 'u02.md', null, 'KISA_vulnerability_guide.pdf', 'u02.md'),
('U-03', '계정 잠금 임계값 설정', '계정관리', '상', '계정 잠금 기능이 설정되어 있지 않거나 부적절하게 설정된 경우, 무차별 대입 공격(Brute Force Attack)에 노출될 수 있습니다.', array['UNIX/Linux']::text[], array['계정', '잠금', '임계값']::text[], 'u03.md', null, 'KISA_vulnerability_guide.pdf', 'u03.md'),
('U-04', '불필요한 계정 제거', '계정관리', '상', '불필요한 계정이 존재할 경우, 공격자가 해당 계정을 이용하여 시스템에 침입할 가능성이 있습니다.', array['UNIX/Linux']::text[], array['불필요한', '계정']::text[], 'u04.md', null, 'KISA_vulnerability_guide.pdf', 'u04.md'),
('U-05', '관리자 그룹에 최소한의 사용자 포함', '파일 및 디렉터리 관리', '상', '관리자 그룹에 불필요한 사용자가 포함되어 있을 경우, 권한 오남용 및 시스템 보안 위험이 증가합니다.', array['UNIX/Linux']::text[], array['관리자', '그룹에', '최소한의', '사용자']::text[], 'u05.md', null, 'KISA_vulnerability_guide.pdf', 'u05.md'),
('U-06', 'Session Timeout 설정', '파일 및 디렉터리 관리', '상', '세션 타임아웃이 설정되어 있지 않거나 부적절하게 긴 시간으로 설정된 경우, 장시간 방치된 세션이 악용될 수 있습니다.', array['UNIX/Linux']::text[], array['Session', 'Timeout']::text[], 'u06.md', null, 'KISA_vulnerability_guide.pdf', 'u06.md'),
('U-07', '홈 디렉터리 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '사용자 홈 디렉터리의 소유자가 해당 사용자가 아니거나 부적절한 권한이 설정된 경우 보안상 위험합니다.', array['UNIX/Linux']::text[], array['소유자']::text[], 'u07.md', null, 'KISA_vulnerability_guide.pdf', 'u07.md'),
('U-08', '홈 디렉터리로 지정한 디렉터리의 존재 관리', '파일 및 디렉터리 관리', '상', '/etc/passwd에 지정된 홈 디렉터리가 실제로 존재하지 않는 경우, 보안상 문제가 발생할 수 있습니다.', array['UNIX/Linux']::text[], array['디렉터리로', '지정한', '디렉터리의', '존재']::text[], 'u08.md', null, 'KISA_vulnerability_guide.pdf', 'u08.md'),
('U-09', '/etc/hosts 파일 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '/etc/hosts 파일을 관리자만 수정할 수 있도록 소유자와 권한을 제한합니다.', array['UNIX/Linux']::text[], array['/etc/hosts', '소유자']::text[], 'u09.md', null, 'KISA_vulnerability_guide.pdf', 'u09.md'),
('U-10', '/etc/(x)inetd.conf 파일 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '`inetd` 또는 `xinetd` 슈퍼 데몬의 설정 파일은 다수의 네트워크 서비스를 일괄적으로 관리합니다. 해당 파일의 소유자나 권한이 적절하지 않으면 비인가자가 설정을 조작해 허용되지 않은 서비스를 열거나, 기존 서비스를 임의로 변경할 수 있습니다.', array['UNIX/Linux']::text[], array['/etc/', 'inetd.conf', '소유자']::text[], 'u10.md', null, 'KISA_vulnerability_guide.pdf', 'u10.md'),
('U-11', '/etc/syslog.conf 파일 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '`/etc/syslog.conf`(또는 배포판에 따라 `/etc/rsyslog.conf`)는 시스템 로그의 저장 위치와 레벨을 정의하는 중요 설정 파일입니다. 해당 파일의 소유자나 권한이 적절하지 않으면 비인가 사용자가 로그 저장 경로를 변경하거나 로그 기록 자체를 비활성화할 수 있어 침해 흔적을 은폐할 위험이 있습니다.', array['UNIX/Linux']::text[], array['/etc/syslog.conf', '소유자']::text[], 'u11.md', null, 'KISA_vulnerability_guide.pdf', 'u11.md'),
('U-12', '/etc/services 파일 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '`/etc/services` 파일은 시스템에서 사용하는 네트워크 서비스 이름과 기본 포트 번호를 정의합니다. 소유자나 권한이 적절하지 않으면 비인가 사용자가 포트 정의를 변경해 정상 서비스를 방해하거나, 허용되지 않은 포트를 열어 악성 서비스를 실행할 위험이 있습니다.', array['UNIX/Linux']::text[], array['/etc/services', '소유자']::text[], 'u12.md', null, 'KISA_vulnerability_guide.pdf', 'u12.md'),
('U-13', 'SUID, SGID 설정 파일 점검', '파일 및 디렉터리 관리', '상', 'SUID/SGID가 설정된 실행 파일은 일시적으로 파일 소유자(또는 그룹)의 권한으로 동작합니다. 불필요한 파일에 이러한 권한이 부여되어 있으면, 공격자가 권한 상승을 통해 root 권한으로 명령을 실행할 위험이 있습니다.', array['UNIX/Linux']::text[], array['SUID', 'SGID', 'SUID/SGID']::text[], 'u13.md', null, 'KISA_vulnerability_guide.pdf', 'u13.md'),
('U-14', '사용자 및 시스템 시작/환경 파일 소유자·권한 설정', '파일 및 디렉터리 관리', '상', '사용자 홈 디렉터리의 환경 설정 파일(예: `.profile`, `.bashrc`, `.cshrc`, `.login`, `.exrc`, `.netrc` 등)은 명령 실행 경로나 초기 환경을 지정합니다. 권한이 느슨하거나 소유자가 적절하지 않으면, 비인가 사용자가 내용을 변조하여 정상 서비스 동작을 방해하거나 악성 명령을 삽입할 수 있습니다.', array['UNIX/Linux']::text[], array['사용자', '시스템', '시작', '소유자']::text[], 'u14.md', null, 'KISA_vulnerability_guide.pdf', 'u14.md'),
('U-15', 'World Writable 파일 점검', '파일 및 디렉터리 관리', '상', '모든 사용자에게 쓰기 권한이 부여된(World Writable) 파일은 누구나 내용을 수정하거나 삭제할 수 있어 악성 코드 삽입, 서비스 방해, 권한 상승 공격에 이용될 수 있습니다.', array['UNIX/Linux']::text[], array['World', 'Writable']::text[], 'u15.md', null, 'KISA_vulnerability_guide.pdf', 'u15.md'),
('U-16', '/dev에 존재하지 않는 Device 파일 점검', '파일 및 디렉터리 관리', '상', '`/dev` 디렉터리는 실제 장치 파일만 존재해야 합니다. 공격자는 루트킷 등을 숨기기 위해 가짜 디바이스 파일을 만들기도 하며, 잘못된 장치 파일은 시스템 오류를 유발할 수 있습니다.', array['UNIX/Linux']::text[], array['/dev', '존재하지', '않는', 'Device']::text[], 'u16.md', null, 'KISA_vulnerability_guide.pdf', 'u16.md'),
('U-17', '$HOME/.rhosts 및 /etc/hosts.equiv 사용 금지', '파일 및 디렉터리 관리', '상', '`/etc/hosts.equiv`와 사용자 홈 디렉터리의 `.rhosts` 파일은 r-command(rlogin, rsh 등) 접근을 제어합니다. 해당 파일에 모든 호스트를 허용하거나(`+`), 권한이 느슨하면 인증 없이 root 권한으로 접속이 허용될 수 있습니다.', array['UNIX/Linux']::text[], array['HOME/.rhosts', '/etc/hosts.equiv', '금지']::text[], 'u17.md', null, 'KISA_vulnerability_guide.pdf', 'u17.md'),
('U-18', '접속 IP 및 포트 제한', '파일 및 디렉터리 관리', '상', 'Telnet, FTP 등 네트워크 서비스에 접속 IP와 포트 제한을 적용하지 않으면, 누구나 서비스를 이용해 시스템에 접근할 수 있습니다. TCP Wrapper, iptables 등으로 허용된 호스트만 접속하도록 제한해야 합니다.', array['UNIX/Linux']::text[], array['접속', 'IP', '포트', 'FTP']::text[], 'u18.md', null, 'KISA_vulnerability_guide.pdf', 'u18.md'),
('U-19', 'finger 서비스 비활성화', '서비스 관리', '상', '`finger` 서비스는 시스템 사용자 정보를 조회할 수 있는 진단 도구입니다. 서비스를 활성화한 채로 두면 외부에서 사용자 계정 정보가 노출되어 패스워드 추측 공격 등의 위험이 커집니다.', array['UNIX/Linux']::text[], array['finger']::text[], 'u19.md', null, 'KISA_vulnerability_guide.pdf', 'u19.md'),
('U-20', 'Anonymous FTP 비활성화', '서비스 관리', '상', 'Anonymous FTP(익명 FTP)는 `anonymous` 또는 `ftp` 계정으로 별도 인증 없이 접속할 수 있도록 하는 기능입니다. 쓰기 권한이 열려 있거나 디렉터리 접근 통제가 미흡하면, 공격자가 악성 파일을 업로드하거나 시스템 정보를 수집하는 데 악용할 수 있습니다.', array['UNIX/Linux']::text[], array['Anonymous', 'FTP']::text[], 'u20.md', null, 'KISA_vulnerability_guide.pdf', 'u20.md'),
('U-21', 'r 계열 서비스 비활성화', '서비스 관리', '상', 'r-command 사용을 통한 원격 접속은 NET Backup 또는 클러스터링 등 용도로 사용되기도 하나, 인증 없이 관리자 원격접속이 가능하여 이에 대한 보안위협을 방지하고자 함. rsh, rlogin, rexec 등의 r command를 이용하여 원격에서 인증절차 없이 터미널 접속, 쉘 명령어를 실행이 가능함.', array['UNIX/Linux']::text[], array['계열', 'NET']::text[], 'u21.md', null, 'KISA_vulnerability_guide.pdf', 'u21.md'),
('U-22', 'crond 관련 파일 소유자 및 권한 설정', '서비스 관리', '상', '`crontab` 명령과 Cron 관련 설정 파일은 시스템에서 반복 작업을 수행하도록 예약하는 핵심 요소입니다. 소유자나 권한이 느슨하면 일반 사용자가 임의로 예약 작업을 등록하거나 악성 스크립트를 실행해 시스템을 손상시킬 수 있습니다.', array['UNIX/Linux']::text[], array['crond', '관련', '소유자']::text[], 'u22.md', null, 'KISA_vulnerability_guide.pdf', 'u22.md'),
('U-23', 'DoS 공격에 취약한 서비스 비활성화', '서비스 관리', '상', '시스템 보안성을 높이기 위해 취약점이 많이 발표된 echo, discard, daytime,chargen, ntp, snmp 등 서비스를 중지함. 해당 서비스가 활성화되어 있는 경우 시스템 정보 유 출 및 DoS(서비스 거부공격)의 대상이 될 수 있음.', array['UNIX/Linux']::text[], array['DoS', '공격에', '취약한']::text[], 'u23.md', null, 'KISA_vulnerability_guide.pdf', 'u23.md'),
('U-24', 'NFS 서비스 비활성화', '서비스 관리', '상', 'NFS(Network File System)는 원격 파일시스템을 로컬처럼 마운트해 사용하는 서비스입니다. 불필요하게 활성화되어 있거나, 보안 설정 없이 사용하면 비인가자가 파일을 읽거나 변경할 수 있고, 루트 권한 확보에도 악용될 수 있습니다.', array['UNIX/Linux']::text[], array['NFS']::text[], 'u24.md', null, 'KISA_vulnerability_guide.pdf', 'u24.md'),
('U-25', 'NFS 접근 통제', '서비스 관리', '상', '접근권한이 없는 비인가자의 접근을 통제함. 접근제한 설정이 적 절하지 않을 경우 인증절차 없이 비인가자의 디렉터리나파일의 접근이 가능하 며, 해당 공유 시스템에 원격으로 마운트하여 중요 파일을 변조하거나 유출할 위험이 있음.', array['UNIX/Linux']::text[], array['NFS']::text[], 'u25.md', null, 'KISA_vulnerability_guide.pdf', 'u25.md'),
('U-26', 'automountd 제거', '서비스 관리', '상', '로컬 공격자가 automountd 데몬에 RPC(Remote Procedure Call)를 보 낼 수있는 취약점이 존재하기 때문에 해당 서비스가 실행중일 경우 서비스를 중지시키기 위함. 파일 시스템의 마운트 옵션을 변경하여 root 권한을 획득할 수 있으며, 로컬공격자가 automountd 프로세스 권한으로 임의의 명령을 실행할 수 있음.', array['UNIX/Linux']::text[], array['automountd', 'RPC']::text[], 'u26.md', null, 'KISA_vulnerability_guide.pdf', 'u26.md'),
('U-27', 'RPC 서비스 확인', '서비스 관리', '상', '다양한 취약성(버퍼 오버플로우, Dos, 원격실행 등)이 존재하는 RPC 서비스를 점검하여 해당 서비스를 비활성화 하도록 함. 버퍼 오버플로우(Buffer Overflow), Dos, 원격실행 등의 취약성이 존재하는RPC 서비스를 통해 비인가자의 root 권한 획득 및 침해사고 발생 위험이 있으므로 서비스를 중지하여야 함.', array['UNIX/Linux']::text[], array['RPC']::text[], 'u27.md', null, 'KISA_vulnerability_guide.pdf', 'u27.md'),
('U-28', 'NIS, NIS+ 점검', '서비스 관리', '상', '안전하지 않은 NIS 서비스를 비활성화 하고 안전한 NIS+ 서비스를 활성화하여 시스템 보안수 준을 향상하고자 함. 보안상 취약한 서비스인 NIS를 사용하는 경우 비인가자가 타시스템의 root권한 획득이 가능하므로 사용하지 않는 것이 가장 바람직하나 만약 NIS를사용해야 하는 경우 사용자 정보보안에 많은 문제점을 내포하고 있는 NIS보다 NIS+를 사용하는 것을 권장함.', array['UNIX/Linux']::text[], array['NIS', 'NIS+']::text[], 'u28.md', null, 'KISA_vulnerability_guide.pdf', 'u28.md'),
('U-29', 'tftp, talk 서비스 비활성화', '서비스 관리', '상', '안전하지 않거나 불필요한 서비스를 제거함으로 써 시스템 보안성 및 리소스의 효율적 운용. 사용하지 않는 서비스나 취약점이 발표된 서비스 운용 시 공격 시도 가능.', array['UNIX/Linux']::text[], array['tftp', 'talk']::text[], 'u29.md', null, 'KISA_vulnerability_guide.pdf', 'u29.md'),
('U-30', 'Sendmail 버전 점검', '서비스 관리', '상', 'Sendmail 서비스 사용 목적 검토 및 취약점이 없는 버전의 사용 유무 점검으로 최적화된 Sendmail 서비스의 운영. 취약점이 발견된 Sendmail 버전의 경우 버 퍼 오버플로우(Buffer Overflow)공격에 의한 시스템 권한 획득 및 주요 정보 요 출 가능성이 있음.', array['UNIX/Linux']::text[], array['Sendmail', '버전']::text[], 'u30.md', null, 'KISA_vulnerability_guide.pdf', 'u30.md'),
('U-31', '스팸 메일 릴레이 제한', '서비스 관리', '상', '스팸 메일 서버로의 악용방지 및 서버 과부하의 방지를 위함. SMTP 서버의 릴레이 기능을 제한하지 않는 경우, 악의적인 사용 목적을 가진 사용자들이 스팸메일 서버로 사용하거나 Dos공격의 대상이 될 수 있음.', array['UNIX/Linux']::text[], array['스팸', '메일', '릴레이', 'SMTP']::text[], 'u31.md', null, 'KISA_vulnerability_guide.pdf', 'u31.md'),
('U-32', '일반사용자의 Sendmail 실행 방지', '서비스 관리', '상', '일반사용자의 q 옵션을 제한하여 Sendmail 설정 및 메일 큐를 강제적으로drop 시킬 수 없게 하여 비인가자에 의한 SMTP 서비스 오류 방지. 일반 사용자가 q 옵션을 이용해서 메일 큐, Sendmail 설정을 보거나 메일 큐를 강제적으로 drop 시 킬 수 있어 악의적으로 SMTP 서버의 오류를 발생시킬 수 있음.', array['UNIX/Linux']::text[], array['일반사용자의', 'Sendmail', '실행', '방지']::text[], 'u32.md', null, 'KISA_vulnerability_guide.pdf', 'u32.md'),
('U-33', 'DNS 보안 버전 패치', '서비스 관리', '상', '취약점이 발표되지 않은 BIND 버전의 사용을 목적으로 함. 최신버전(2016.01 기 준 9.10.3-P2) 이하의 버전에서는 서비스거부 공격, 버 퍼오버플로우(Buffer Overflow) 및 DNS 서버 원격 침입 등의 취약성이 존재함.', array['UNIX/Linux']::text[], array['DNS', '버전', 'BIND']::text[], 'u33.md', null, 'KISA_vulnerability_guide.pdf', 'u33.md'),
('U-34', 'DNS Zone Transfer 설정 제한', '서비스 관리', '상', 'Zone Transfer는 Primary DNS와 Secondary DNS 간에 존 정보를 동기화하기 위한 기능입니다. 허용 대상이 제한되지 않으면, 외부 공격자가 Zone Transfer를 요청하여 전체 도메인 정보(호스트명, IP, 네트워크 구조 등)를 수집할 수 있습니다.', array['UNIX/Linux']::text[], array['DNS', 'Zone', 'Transfer', 'IP']::text[], 'u34.md', null, 'KISA_vulnerability_guide.pdf', 'u34.md'),
('U-35', '웹서비스 디렉토리 리스팅 제거', '서비스 관리', '상', 'Apache 등 웹 서버 설정에서 `Options Indexes`가 활성화되어 있으면, 디렉터리 내 파일 목록이 외부에 그대로 노출됩니다. 백업 파일, 소스 코드, 설정 파일 등 외부에 공개되면 안 되는 자료가 노출될 수 있고, 공격자가 시스템 구조를 파악하는 데 악용됩니다.', array['UNIX/Linux']::text[], array['웹서비스', '리스팅']::text[], 'u35.md', null, 'KISA_vulnerability_guide.pdf', 'u35.md'),
('U-36', '웹서비스 웹 프로세스 권한 제한', '서비스 관리', '상', 'Apache 데몬을 root 권한으로 구동하지 않고 별도의 권한으로 구동함으로써 침해사고 발생 시 피해범위 확산 방지를 목적으로 함. 웹서비스 데몬을 root 권한으로 실행시 웹서비스가 파일을 생성, 수정하는과정에서 웹서비스에 해 당하지 않는 파일도 root 권한에 의해 쓰기가 가능하며 해킹 발생시 root 권한이 노출 될 수 있음.', array['UNIX/Linux']::text[], array['웹서비스', '프로세스']::text[], 'u36.md', null, 'KISA_vulnerability_guide.pdf', 'u36.md'),
('U-37', '웹서비스 상위 디렉토리 접근 금지', '서비스 관리', '상', '상위 경로 이동 명령으로 비인가자의 특정 디렉터리에 대한 접근 및 열 람을제한하여 중요 파일 및 데이터 보호를 목적으로 함. 상위 경로로 이동하는 것이 가능할 경우 접근하고자 하는 디렉터리의 하위경로에 접속하여 상위경로로 이동함으로 써 악의적인 목적을 가진 사용자의접근이 가능함.', array['UNIX/Linux']::text[], array['웹서비스', '상위', '금지']::text[], 'u37.md', null, 'KISA_vulnerability_guide.pdf', 'u37.md'),
('U-38', '웹서비스 불필요한 파일 제거', '서비스 관리', '상', 'Apache 설치 시 디 폴트로 설치되는 불필요한 파일을 제거함을 목적으로 함.. Apache 설치 시 htdocs 디렉터리 내에 매뉴얼 파일은 시스템 관련정보를노출하거나 해킹에 악용될 수 있음.', array['UNIX/Linux']::text[], array['웹서비스', '불필요한']::text[], 'u38.md', null, 'KISA_vulnerability_guide.pdf', 'u38.md'),
('U-39', '웹서비스 심볼릭 링크 사용 금지', '서비스 관리', '상', '웹 서비스 디렉터리에서 심볼릭 링크(`FollowSymLinks`)나 `Alias` 설정을 무분별하게 허용하면, 웹 루트 밖의 민감한 경로나 시스템 루트를 노출시킬 수 있습니다. 공격자는 링크를 통해 시스템 파일을 열람하거나 악성 스크립트를 실행할 수 있습니다.', array['UNIX/Linux']::text[], array['웹서비스', '심볼릭', '링크', '금지']::text[], 'u39.md', null, 'KISA_vulnerability_guide.pdf', 'u39.md'),
('U-40', '웹서비스 파일 업로드 및 다운로드 제한', '서비스 관리', '상', '기반시설 특성상 원칙적으로 파일 업로드 및 다운로드를 금지하고 있지 만불가피하게 필요시 용량 사이즈를 제한함으로써 불필요한 업로드와 다운로드를 방지해 서버의 과부하 예방 및 자원을 효율적으로 관리하기 위함. 악의적 목적을 가진 사용자가 반복 업로드 및 웹 쉘 공격 등으로 시스템 권한을 탈취하거나 대용 량 파일의 반복 업로드로 서버자원을 고 갈시키는 공격의 위험이 있음.', array['UNIX/Linux']::text[], array['웹서비스', '업로드', '다운로드']::text[], 'u40.md', null, 'KISA_vulnerability_guide.pdf', 'u40.md'),
('U-41', '웹서비스 영역의 분리', '서비스 관리', '상', '웹 서비스 영역과 시스템 영역을 분리시 켜서 웹 서비스의 침해가 시스템 영역으로 확장될 가능성을 최소화하기 위함. 웹 서버의 루트 디렉터리와 OS의 루트 디렉터리를 다 르게 지정하지 않았을경우, 비인가자가 웹 서비스를 통해 해 킹이 성공할 경우 시스템 영역 까지 접근이 가능하여 피해가 확장될 수 있음.', array['UNIX/Linux']::text[], array['웹서비스', '영역의', '분리', 'OS']::text[], 'u41.md', null, 'KISA_vulnerability_guide.pdf', 'u41.md'),
('U-42', '최신 보안패치 및 벤더 권고사항 적용', '패치 관리', '상', '주기적인 패치 적용을 통하여 보안성 및 시스템 안정성을 확보함. 최신 보안패치가 적용되지 않을 경우, 이미 알려진 취약점을 통하여 공격자에 의해 시스템 침해사고 발생 가능성이 존재함.', array['UNIX/Linux']::text[], array['최신', '보안패치', '벤더', '권고사항']::text[], 'u42.md', null, 'KISA_vulnerability_guide.pdf', 'u42.md'),
('U-43', '로그의 정기적 검토 및 보고', '로그 관리', '상', '정기적인 로그 점검을 통해 안정적인 시스템 상 태 유지 및 외부 공격 여부를 파악하기 위함. 로그의 검토 및 보고 절차가 없는 경우 외부 침입 시도에 대한 식별이 누락될 수 있고, 침입 시도가 의심되는 사례 발견 시 관련 자료를 분석하여 해당장비에 대한 접근을 차단하는 등의 추가 조치가 어려움.', array['UNIX/Linux']::text[], array['로그의', '정기적', '검토', '보고']::text[], 'u43.md', null, 'KISA_vulnerability_guide.pdf', 'u43.md'),
('U-44', 'root 이외의 UID가 ‘0’ 금지', '계정관리', '중', 'root 계정과 동일한 UID가 존재하는지 점검하여 root권한이 일반 사용자 계정이나 비인가자의 접근 위협에 안전하 게 보호되고 있는지 확인하기 위함. root 계정과 동일 UID가 설정되어 있는 일반사용자 계정도 root 권한을 부여받아 관리자가 실행 할 수 있는 모든 작업이 가능함(서비스 시작, 중지,재부팅, root 권한 파일 편집 등)/root와 동일한 UID를 사용하 므로 사용자 감사 추적 시 어려움이 발생함.', array['UNIX/Linux']::text[], array['root', '이외의', 'UID', '금지']::text[], 'u44.md', null, 'KISA_vulnerability_guide.pdf', 'u44.md'),
('U-45', 'root 계정 su 사용 제한', '계정관리', '하', '`su` 명령은 다른 계정(특히 root)으로 전환할 때 사용됩니다. 모든 사용자가 `su`를 실행할 수 있도록 허용하면, 권한 상승 위험이 커집니다. 특정 그룹에 속한 사용자만 `su` 명령을 사용할 수 있도록 제한해야 합니다.', array['UNIX/Linux']::text[], array['root', '계정', 'su']::text[], 'u45.md', null, 'KISA_vulnerability_guide.pdf', 'u45.md'),
('U-46', '패스워드 최소 길이 설정', '계정관리', '중', '패스워드 길이가 짧으면 사전 대입 공격, 무차별 대입 공격 등에 취약합니다. 운영 정책에서 최소 8자 이상(특수문자 포함 등)을 요구하도록 설정해야 합니다.', array['UNIX/Linux']::text[], array['패스워드', '길이']::text[], 'u46.md', null, 'KISA_vulnerability_guide.pdf', 'u46.md'),
('U-47', '패스워드 최대 사용기간 설정', '계정관리', '중', '패스워드를 장기간 변경하지 않으면 유출 위험이 커집니다. 최대 사용 기간을 90일(12주) 이하로 제한해 정기적인 변경을 강제해야 합니다.', array['UNIX/Linux']::text[], array['패스워드', '사용기간']::text[], 'u47.md', null, 'KISA_vulnerability_guide.pdf', 'u47.md'),
('U-48', '패스워드 최소 사용기간 설정', '계정관리', '중', '패스워드 최소 사용기간을 설정하지 않으면 사용자가 즉시 여러 번 변경해 이전 암호로 되돌리는 방식으로 정책을무력화할 수 있습니다. 최소 사용기간과 패스워드 이력(History) 설정을 함께 적용해야 합니다.', array['UNIX/Linux']::text[], array['패스워드', '사용기간']::text[], 'u48.md', null, 'KISA_vulnerability_guide.pdf', 'u48.md'),
('U-49', '불필요한 계정 제거', '계정관리', '하', '불필요한 계정이 존재하는지 점검하여 관리되지 않은 계정에 의한 침입에대비하는지 확인하기 위함. 로그인이 가능하고 현재 사용하지 않는 불필요한 계정은 사용 중인 계정보다상대적으로 관리가 취약하여 공격자의 목표가 되어 계정이 탈취 될 수 있음※ 퇴직, 전직, 휴직 등의 사유발생시 즉시 권한을 회수.', array['UNIX/Linux']::text[], array['불필요한', '계정']::text[], 'u49.md', null, 'KISA_vulnerability_guide.pdf', 'u49.md'),
('U-50', '관리자 그룹에 최소한의 계정 포함', '계정관리', '하', '관리자 그룹에 최소한의 계정 만 존재하는지 점검하여 불필요하 게 권한이 남용되고 있는지 확인하기 위함. 시스템을 관리하는 root 계정이 속한 그룹은 시스템 운영 파일에 대한 접근권한이 부여되어 있으 므로 해당 관리자 그룹에 속한 계정이 비인가자에 게유출될 경우 관리자 권한으로 시스템에 접근하여 계정 정보 유 출, 환경설정파일 및 디렉터리 변 조 등의 위협이 존재함.', array['UNIX/Linux']::text[], array['관리자', '그룹에', '최소한의', '계정']::text[], 'u50.md', null, 'KISA_vulnerability_guide.pdf', 'u50.md'),
('U-51', '계정이 존재하지 않는 GID 금지', '계정관리', '하', '시스템에 불필요한 그룹이 존재하는지 점검하여 불필요한 그룹의 소유권으로 설정되어 있는 파일의 노출에 의해 발생할 수 있는 위험에 대한 대비가되어 있는지 확인하기 위함. 계정이 존재하지 않는 그룹은 현재 사용되고 있는 그룹이 아 닌 불필요한 그룹으로 삭제 조치가 필요함.', array['UNIX/Linux']::text[], array['계정이', '존재하지', '않는', 'GID']::text[], 'u51.md', null, 'KISA_vulnerability_guide.pdf', 'u51.md'),
('U-52', '동일한 UID 금지', '계정관리', '중', 'UID가 동일한 사용자 계정을 점검함으로 써 타 사용자 계정 소유의 파일 및 디렉터리로의 악의적 접근 예방 및 침해사고 시 명확한 감사추적을 목적으로 함. 중복된 UID가 존재할 경우 시스템은 동일한 사용자로 인 식하여 소유자의 권한이 중복되어 불필요한 권한이 부여되 며 시스템 로그를 이용한 감사 추적시 사용자가 구분되지 않음 (권한 할 당은 그룹권한을 이용하여 운영).', array['UNIX/Linux']::text[], array['동일한', 'UID', '금지']::text[], 'u52.md', null, 'KISA_vulnerability_guide.pdf', 'u52.md'),
('U-53', '사용자 shell 점검', '계정관리', '하', '로그인이 불필요한 계정에 쉘 설정을 제거하여, 로그인이 필요하지 않은 계정을 통한 시스템 명령어를 실행하지 못하게 하기 위함. 로그인이 불필요한 계정은 일반적으로 OS 설치 시 기 본적으로 생성되는 계정으로 쉘이 설정되어 있을 경우, 공격자는 기 본 계정들을 이용하여 시스템에 명령어를 실행 할 수 있음.', array['UNIX/Linux']::text[], array['사용자', 'shell', 'OS']::text[], 'u53.md', null, 'KISA_vulnerability_guide.pdf', 'u53.md'),
('U-54', 'Session Timeout 설정', '계정관리', '하', '사용자 터미널 세션에 시간 제한(Session Timeout)을 두지 않으면, 로그인된 세션이 장시간 방치되면서 비인가자가 동일 화면을 이용해 시스템을 조작할 수 있습니다. 일정 시간 입력이 없으면 자동으로 세션을 종료하도록 설정해야 합니다.', array['UNIX/Linux']::text[], array['Session', 'Timeout']::text[], 'u54.md', null, 'KISA_vulnerability_guide.pdf', 'u54.md'),
('U-55', 'hosts. lpd 파일 소유자 및 권한 설정', '파일 및 디렉터리 관리', '하', '비인가자의 임의적인 hosts.lpd 변 조를 막기 위해 hosts.lpd 파일 삭제 또는소유자 및 권한 관리를 해 야 함. hosts.lpd 파일의 접근권한이 적 절하지 않을 경우 비인가자가 /etc/hosts.lpd파일을 수정하여 허용 된 사용자의 서비스를 방해할 수 있으 며, 호스트 정보를 획득 할 수 있음.', array['UNIX/Linux']::text[], array['hosts', 'lpd', '소유자']::text[], 'u55.md', null, 'KISA_vulnerability_guide.pdf', 'u55.md'),
('U-56', 'UMASK 설정 관리', '파일 및 디렉터리 관리', '중', '잘못 설정된 UMASK 값으로 인해 신 규 파일에 대한 과도한 권한 부여되는것을 방지하기 위함. 잘못된 UMASK 값으로 인해 파일 및 디렉터리 생성시 과도하게 퍼미션이부여 될 수 있음.', array['UNIX/Linux']::text[], array['UMASK']::text[], 'u56.md', null, 'KISA_vulnerability_guide.pdf', 'u56.md'),
('U-57', '홈디렉토리 소유자 및 권한 설정', '파일 및 디렉터리 관리', '상', '사용자 홈 디렉터리 내 설정파일이 비인가자에 의한 변 조를 방지함. 홈 디렉터리 내 설정파일 변 조 시 정상적인 서비스 이용이 제한 될 우려가존재함.', array['UNIX/Linux']::text[], array['홈디렉토리', '소유자']::text[], 'u57.md', null, 'KISA_vulnerability_guide.pdf', 'u57.md'),
('U-58', '홈디렉토리로 지정한 디렉토리의 존재 관리', '파일 및 디렉터리 관리', '중', 'home 이외 사용자의 홈 디렉터리 존재 여부를 점검하여 비인가자가 시스템 명령어의 무단 사용을 방지하기 위함. passwd 파일에 설정 된 홈디렉터리가 존재하지 않는 경우, 해 당 계정으로 로그인시 홈디렉터리가 루트 디렉터리(“/“)로 할 당되어 접근이 가능함.', array['UNIX/Linux']::text[], array['홈디렉토리로', '지정한', '디렉토리의', '존재']::text[], 'u58.md', null, 'KISA_vulnerability_guide.pdf', 'u58.md'),
('U-59', '숨겨진 파일 및 디렉토리 검색 및 제거', '파일 및 디렉터리 관리', '하', '숨겨진 파일 및 디렉터리 중 의심스러운 내용은 정상 사용자가 아 닌 공격자에 의해 생성되었을 가능성이 높음으로 이를 발견하여 제거함. 공격자는 숨겨진 파일 및 디렉터리를 통해 시스템 정보 습득, 파일 임의 변경 등을 할 수 있음.', array['UNIX/Linux']::text[], array['숨겨진', '검색']::text[], 'u59.md', null, 'KISA_vulnerability_guide.pdf', 'u59.md'),
('U-60', 'ssh 원격접속 허용', '서비스 관리', '중', '비교적 안전한 SSH 프로토 콜을 사용함으로써 스니핑 등 아이디/패스워드의누출의 방지를 목적으로 함. 원격 접속 시 Telnet, FTP 등은 암호화되지 않은 상 태로 데이터를 전송하기때문에 아이디/패스워드 및 중요 정보가 외부로 유 출될 위험성이 있음.', array['UNIX/Linux']::text[], array['ssh', '원격접속', '허용', 'SSH']::text[], 'u60.md', null, 'KISA_vulnerability_guide.pdf', 'u60.md'),
('U-61', 'ftp 서비스 확인', '서비스 관리', '하', '취약한 서비스인 FTP서비스를 가 급적 제한함을 목적으로 함. FTP 서비스는 통신구간이 평문으로 전송되어 계정정보(아이디, 패스워드) 및전송 데이터의 스니핑이 가능함.', array['UNIX/Linux']::text[], array['ftp', 'FTP']::text[], 'u61.md', null, 'KISA_vulnerability_guide.pdf', 'u61.md'),
('U-62', 'ftp 계정 shell 제한', '서비스 관리', '중', 'FTP 서비스 설치 시 기 본으로 생성되는 ftp 계정은 로그인이 필요하지 않은계정으로 쉘을 제한하여 해당 계정으로의 시스템 접근을 차단하기 위함. 불필요한 기본 계정에 쉘(Shell)을 부여할 경우, 공격자에 게 해당 계정이 노출되어 ftp 기본 계정으로 시스템 접근하여 공격이 가능해 짐.', array['UNIX/Linux']::text[], array['ftp', '계정', 'shell', 'FTP']::text[], 'u62.md', null, 'KISA_vulnerability_guide.pdf', 'u62.md'),
('U-63', 'ftpusers 파일 소유자 및 권한 설정', '서비스 관리', '하', '비인가자들의 ftp 접속을 차단하기 위해 ftpusers 파일 소유자 및 권한을 관리해야함. ftpusers 파일에 인가되지 않은 사용자를 등록하여 해 당 계정을 이용, 불법적인 FTP 서비스에 접근이 가능함.', array['UNIX/Linux']::text[], array['ftpusers', '소유자', 'FTP']::text[], 'u63.md', null, 'KISA_vulnerability_guide.pdf', 'u63.md'),
('U-64', 'ftpusers 파일 설정(FTP 서비스 root 계정 접근제한)', '서비스 관리', '중', 'root의 FTP 직접 접속을 방지하여 root 패스워드 정보를 노출되지 않도록하기 위함. FTP 서비스는 아이디 및 패스워드가 암호화되지 않은 채로 전송되어 스니핑에 의해서 관리자 계정의 아이디 및 패스워드가 노출될 수 있음.', array['UNIX/Linux']::text[], array['ftpusers', 'FTP', 'root', '계정']::text[], 'u64.md', null, 'KISA_vulnerability_guide.pdf', 'u64.md'),
('U-65', 'at 서비스 권한 설정', '서비스 관리', '중', 'FTP 서비스 설치 시 기 본으로 생성되는 ftp 계정은 로그인이 필요하지 않은계정으로 쉘을 제한하여 해당 계정으로의 시스템 접근을 차단하기 위함. 불필요한 기본 계정에 쉘(Shell)을 부여할 경우, 공격자에 게 해당 계정이 노출되어 ftp 기본 계정으로 시스템 접근하여 공격이 가능해 짐.', array['UNIX/Linux']::text[], array['at', 'FTP']::text[], 'u65.md', null, 'KISA_vulnerability_guide.pdf', 'u65.md'),
('U-66', 'SNMP 서비스 구동 점검', '서비스 관리', '중', '불필요한 SNMP 서비스 활성화로 인해 필요 이상의 정보가 노출되는 것을막기 위해 SNMP 서비스를 중지해야함. SNMP 서비스로 인하여 시스템의 주요 정보 유 출 및 정보의 불법수정이 발생할 수 있음.', array['UNIX/Linux']::text[], array['SNMP', '구동']::text[], 'u66.md', null, 'KISA_vulnerability_guide.pdf', 'u66.md'),
('U-67', 'SNMP 서비스 Community String의 복잡성 설정', '서비스 관리', '중', 'Community String 기 본 설정인 Public, Private는 공 개된 내용으로 공격자가이를 이용하여 SNMP 서비스를 통해 시스템 정보를 얻을 수 있기 때문에Community String을 유 추하지 못하도록 설정해야함. Community String은 Default로 public, private로 설정 된 경우가 많으며, 이를 변경하지 않으 면 이 String을 악용하여 환경설정 파일 열 람 및 수정을 통한 공격, 간단한 정보수집에서부터 관리자 권한 획득 및 Dos공격까지 다양한 형태의 공격이 가능함.', array['UNIX/Linux']::text[], array['SNMP', 'Community', 'String', '복잡성']::text[], 'u67.md', null, 'KISA_vulnerability_guide.pdf', 'u67.md'),
('U-68', '로그온 시 경고 메시지 제공', '서비스 관리', '하', '비인가자들에게 서버에 대한 불필요한 정보를 제공하지 않고, 서버 접속 시관계자만 접속해야 한다는 경각심을 심어 주기위해 경고 메시지 설정이 필요함. 로그인 배너가 설정되지 않을 경우 배너에 서버 OS 버전 및 서비스 버전이공격자에게 노출될 수 있으며 공격자는 이러한 정보를 통하여 해 당 OS 및서비스의 취약점을 이용하여 공격을 시도할 수 있음.', array['UNIX/Linux']::text[], array['경고', '메시지', '제공', 'OS']::text[], 'u68.md', null, 'KISA_vulnerability_guide.pdf', 'u68.md'),
('U-69', 'NFS 설정파일 접근권한', '서비스 관리', '중', '비인가자에 의한 불법적인 외부 시스템 마운트를 차단하기 위해 NFS 접근제어 파일의 소유자 및 파일 권한을 설정. NFS 접근제어 설정파일에 대한 권한 관리가 이 루어지지 않을 시 인가되지않은 사용자를 등록하고 파일시스템을 마운트하여 불법적인 변 조를 시도할수 있음.', array['UNIX/Linux']::text[], array['NFS', '설정파일', '접근권한']::text[], 'u69.md', null, 'KISA_vulnerability_guide.pdf', 'u69.md'),
('U-70', 'expn, vrfy 명령어 제한', '서비스 관리', '중', 'SMTP 서비스의 expn, vrfy 명령을 통한 정보 유 출을 막기 위하여 두 명령어를 사용하지 못하게 옵션을 설정해야함. VRFY, EXPN 명령어를 통하여 특정 사용자 계정의 존재유무를 알 수 있고,사용자의 정보를 외부로 유 출 할 수 있음.', array['UNIX/Linux']::text[], array['expn', 'vrfy', '명령어', 'SMTP']::text[], 'u70.md', null, 'KISA_vulnerability_guide.pdf', 'u70.md'),
('U-71', 'Apache 웹 서비스 정보 숨김', '서비스 관리', '중', 'Apache HTTP Server는 기본 설정에서 응답 헤더(`Server`)나 오류 페이지에 웹 서버 버전과 운영체제 정보 등을 노출합니다. 이러한 정보는 공격자가 취약점을 찾는 데 악용될 수 있으므로 최소한의 정보만 제공하도록 제한해야 합니다.', array['UNIX/Linux']::text[], array['Apache', '숨김', 'HTTP']::text[], 'u71.md', null, 'KISA_vulnerability_guide.pdf', 'u71.md'),
('U-72', '정책에 따른 시스템 로깅 설정', '로그 관리', '하', '보안 사고 발생 시 원인 분석과 각종 침해 사실을 확인하기 위해서는 체계적인 로그 기록이 필요합니다. 로깅 설정이 되어 있지 않으면 사건 원인 규명이 어렵고, 법적 이슈에 대비할 충분한 증거를 확보하기 어렵습니다.', array['UNIX/Linux']::text[], array['책에', '따른', '시스템']::text[], 'u72.md', null, 'KISA_vulnerability_guide.pdf', 'u72.md')
on conflict (code) do update set
  title = excluded.title,
  category = excluded.category,
  severity = excluded.severity,
  summary = excluded.summary,
  os = excluded.os,
  tags = excluded.tags,
  markdown_path = excluded.markdown_path,
  updated_at = excluded.updated_at,
  source_pdf = excluded.source_pdf,
  source_markdown = excluded.source_markdown;
