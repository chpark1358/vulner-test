import fs from "node:fs";
import path from "node:path";
import { createClient } from "@supabase/supabase-js";

const root = process.cwd();
const envPath = path.join(root, ".env.local");
const storageRoot = path.join(root, "supabase", "storage");

function readLocalEnv() {
  const entries = fs
    .readFileSync(envPath, "utf8")
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1)];
    });
  return Object.fromEntries(entries);
}

function contentType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  if (ext === ".md") return "text/markdown; charset=utf-8";
  if (ext === ".php") return "text/x-php; charset=utf-8";
  if (ext === ".pdf") return "application/pdf";
  if (ext === ".exe") return "application/vnd.microsoft.portable-executable";
  if (ext === ".sh") return "text/x-shellscript; charset=utf-8";
  return "application/octet-stream";
}

function listFiles(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const files = [];
  for (const item of fs.readdirSync(dir, { withFileTypes: true })) {
    const itemPath = path.join(dir, item.name);
    if (item.isDirectory()) {
      files.push(...listFiles(itemPath));
    } else {
      files.push(itemPath);
    }
  }
  return files;
}

const localEnv = readLocalEnv();
const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

if (!serviceRoleKey) {
  throw new Error("Set SUPABASE_SERVICE_ROLE_KEY before running this upload script.");
}

const supabase = createClient(localEnv.VITE_SUPABASE_URL, serviceRoleKey, {
  auth: { persistSession: false },
});

const buckets = [
  { name: "markdown", public: true },
  { name: "scripts", public: false },
  { name: "pdfs", public: true },
];

for (const bucketConfig of buckets) {
  const { error: createError } = await supabase.storage.createBucket(bucketConfig.name, {
    public: bucketConfig.public,
  });

  if (createError && !/already exists/i.test(createError.message)) {
    throw new Error(`${bucketConfig.name}: ${createError.message}`);
  }

  if (createError) {
    const { error: updateError } = await supabase.storage.updateBucket(bucketConfig.name, {
      public: bucketConfig.public,
    });
    if (updateError) {
      throw new Error(`${bucketConfig.name}: ${updateError.message}`);
    }
  }
}

for (const { name: bucket } of buckets) {
  const bucketDir = path.join(storageRoot, bucket);
  for (const filePath of listFiles(bucketDir)) {
    const objectPath = path.relative(bucketDir, filePath).replaceAll(path.sep, "/");
    const body = fs.readFileSync(filePath);
    const { error } = await supabase.storage.from(bucket).upload(objectPath, body, {
      contentType: contentType(filePath),
      upsert: true,
    });

    if (error) {
      throw new Error(`${bucket}/${objectPath}: ${error.message}`);
    }

    console.log(`uploaded ${bucket}/${objectPath}`);
  }
}
