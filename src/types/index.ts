export interface Vulnerability {
  code: string;
  title: string;
  category: string;
  severity: string;
  summary: string;
  os: string[] | null;
  tags: string[] | null;
  markdown_path: string;
  updated_at: string | null;
  source_pdf?: string | null;
  source_markdown?: string | null;
}

export interface UserProfile {
  id: string;
  email: string;
  display_name?: string | null;
}

export interface UserSettings {
  user_id?: string;
  theme?: "light" | "dark";
  page_size?: number;
  favorites?: string[];
  search_history?: string[];
  recent_items?: string[];
}
