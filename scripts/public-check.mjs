import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" })
  .split("\0")
  .filter(Boolean);
const issues = [];
const secrets = [
  /AIza[0-9A-Za-z_-]{30,}/g,
  /gh[pousr]_[A-Za-z0-9_]{30,}/g,
  /github_pat_[A-Za-z0-9_]{30,}/g,
  /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g,
  /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+/g,
  /EAA[A-Za-z0-9]{60,}/g,
];
for (const file of files) {
  if (
    /(^|\/)\.env(?:[./]|$)|\.(pem|key|p12|pfx|sqlite|db|log|zip)$/i.test(
      file,
    ) ||
    /(^|\/)(node_modules|dist|coverage|\.local)(\/|$)/.test(file)
  )
    issues.push(`${file}: forbidden file`);
  const text = readFileSync(file).toString("utf8");
  if (
    secrets.some((pattern) => {
      pattern.lastIndex = 0;
      return pattern.test(text);
    })
  )
    issues.push(`${file}: possible credential (redacted)`);
}
if (issues.length) {
  console.error(issues.join("\n"));
  process.exit(1);
}
console.log(`Public file check passed: ${files.length} tracked files.`);
