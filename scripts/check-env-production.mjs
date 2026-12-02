#!/usr/bin/env node
import { readFileSync } from 'node:fs';

const FILE = '.env.production';
const PUBLIC_KEY = /^NEXT_PUBLIC_[A-Za-z0-9_]*$/;
const SECRET_LIKE = /KEY|TOKEN|SECRET/i;
const SITE_URL_KEY = 'NEXT_PUBLIC_SITE_URL';
const LOCAL_HOSTS = /localhost|127\.0\.0\.1|0\.0\.0\.0/i;

let raw;
try {
  raw = readFileSync(FILE, 'utf8');
} catch {
  console.error(`::error file=${FILE}::${FILE} 缺失：生产构建依赖它的 ${SITE_URL_KEY}，否则 RSS / sitemap / robots 会退回 localhost`);
  process.exit(1);
}

const text = raw.replace(/^\uFEFF/, '');
const errors = [];

text.split(/\r?\n/).forEach((line, index) => {
  const lineNo = index + 1;
  if (!line.trim() || line.trimStart().startsWith('#')) return;

  const eq = line.indexOf('=');
  if (eq === -1) {
    errors.push(`${lineNo}\t变量行缺少等号`);
    return;
  }

  const key = line.slice(0, eq).trim();
  const value = line.slice(eq + 1).trim();

  if (!PUBLIC_KEY.test(key)) {
    errors.push(`${lineNo}\t${key} 不是 NEXT_PUBLIC_ 前缀的公开变量`);
    return;
  }

  if (SECRET_LIKE.test(key)) {
    errors.push(`${lineNo}\t${key} 的变量名包含 KEY/TOKEN/SECRET，公开前缀的变量会被打包进浏览器，不能承载密钥`);
  }

  if (SECRET_LIKE.test(value)) {
    errors.push(`${lineNo}\t${key} 的值疑似包含 KEY/TOKEN/SECRET，密钥不应入库`);
  }

  if (key === SITE_URL_KEY) {
    if (!/^https?:\/\//i.test(value)) {
      errors.push(`${lineNo}\t${SITE_URL_KEY} 必须以 http:// 或 https:// 开头，当前值：${value}`);
    }
    if (LOCAL_HOSTS.test(value)) {
      errors.push(`${lineNo}\t${SITE_URL_KEY} 不能指向本机地址，线上 RSS / sitemap 会退回 localhost`);
    }
  }
});

if (errors.length) {
  for (const item of errors) {
    const [lineNo, message] = item.split('\t');
    console.error(`::error file=${FILE},line=${lineNo}::${message}`);
  }
  process.exit(1);
}

console.log(`${FILE} 校验通过`);
