import fs from "node:fs";
import path from "node:path";

const root = process.cwd();
const originalPath = path.join(root, "vulnerabilities.original.json");
const transformedPath = path.join(root, "vulnerabilities.json");
const supabaseDir = path.join(root, "supabase");
const storageDir = path.join(supabaseDir, "storage");
const markdownDir = path.join(storageDir, "markdown");
const scriptsDir = path.join(storageDir, "scripts");
const pdfsDir = path.join(storageDir, "pdfs");
const migrationPath = path.join(
  supabaseDir,
  "migrations",
  "20260527000000_rebuild_schema.sql",
);
const seedPath = path.join(supabaseDir, "seed.sql");
const rebuildPath = path.join(supabaseDir, "rebuild.sql");

function ensureDir(dir) {
  fs.mkdirSync(dir, { recursive: true });
}

function sqlString(value) {
  if (value === null || value === undefined || value === "") {
    return "null";
  }
  return `'${String(value).replaceAll("'", "''")}'`;
}

function sqlTextArray(values) {
  if (!Array.isArray(values)) {
    return "null";
  }
  return `array[${values.map(sqlString).join(", ")}]::text[]`;
}

function extractPhp(markdown) {
  const match = markdown.match(/```php\n([\s\S]*?)\n```/);
  return match?.[1]?.trimEnd() ?? null;
}

ensureDir(markdownDir);
ensureDir(scriptsDir);
ensureDir(pdfsDir);

const originalRows = JSON.parse(fs.readFileSync(originalPath, "utf8"));
const transformedRows = JSON.parse(fs.readFileSync(transformedPath, "utf8"));
const originalByCode = new Map(originalRows.map((row) => [row.code, row]));

for (const row of originalRows) {
  const markdownPath = row.source?.markdown;
  if (!markdownPath || !row.markdown) {
    continue;
  }
  fs.writeFileSync(path.join(markdownDir, markdownPath), row.markdown, "utf8");

  if (row.code === "U-09") {
    fs.writeFileSync(path.join(markdownDir, "security_patch.md"), row.markdown, "utf8");
    const php = extractPhp(row.markdown);
    if (php) {
      fs.writeFileSync(
        path.join(scriptsDir, "Security_Patch_3.12(rocky).php"),
        `${php}\n`,
        "utf8",
      );
    }
  }
}

const pdfPath = path.join(root, "KISA_vulnerability_guide.pdf");
if (fs.existsSync(pdfPath)) {
  fs.copyFileSync(pdfPath, path.join(pdfsDir, "KISA_vulnerability_guide.pdf"));
}

const values = transformedRows.map((row) => {
  const original = originalByCode.get(row.code);
  const sourcePdf = row.source?.pdf?.file ?? original?.source?.pdf?.file ?? null;
  const sourceMarkdown = row.source?.markdown ?? original?.source?.markdown ?? row.markdown_path;
  return `(${[
    sqlString(row.code),
    sqlString(row.title),
    sqlString(row.category),
    sqlString(row.severity),
    sqlString(row.summary),
    sqlTextArray(row.os),
    sqlTextArray(row.tags),
    sqlString(row.markdown_path),
    sqlString(row.updated_at ?? row.updatedAt ?? null),
    sqlString(sourcePdf),
    sqlString(sourceMarkdown),
  ].join(", ")})`;
});

const seedSql = `truncate table public.vulnerabilities;\n\ninsert into public.vulnerabilities (\n  code,\n  title,\n  category,\n  severity,\n  summary,\n  os,\n  tags,\n  markdown_path,\n  updated_at,\n  source_pdf,\n  source_markdown\n)\nvalues\n${values.join(",\n")}\non conflict (code) do update set\n  title = excluded.title,\n  category = excluded.category,\n  severity = excluded.severity,\n  summary = excluded.summary,\n  os = excluded.os,\n  tags = excluded.tags,\n  markdown_path = excluded.markdown_path,\n  updated_at = excluded.updated_at,\n  source_pdf = excluded.source_pdf,\n  source_markdown = excluded.source_markdown;\n`;

fs.writeFileSync(seedPath, seedSql, "utf8");

const migrationSql = fs.readFileSync(migrationPath, "utf8");
fs.writeFileSync(rebuildPath, `${migrationSql.trim()}\n\n${seedSql}`, "utf8");

console.log(`Generated ${originalRows.length} markdown files in ${path.relative(root, markdownDir)}`);
console.log(`Generated ${path.relative(root, seedPath)}`);
console.log(`Generated ${path.relative(root, rebuildPath)}`);
