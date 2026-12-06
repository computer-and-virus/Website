const fs = require('fs');
const path = require('path');
const { execSync } = require('child_process');

const answersDir = path.join(process.cwd(), 'answers');
const outputFile = path.join(process.cwd(), 'answers-index.json');

// 支持的分类标签提取逻辑
function getFiles(dir, baseDir = '') {
  let results = [];
  if (!fs.existsSync(dir)) return results;
  const list = fs.readdirSync(dir);
  for (const file of list) {
    if (file.startsWith('.')) continue;
    const filePath = path.join(dir, file);
    const stat = fs.statSync(filePath);
    if (stat.isDirectory()) {
      results = results.concat(getFiles(filePath, path.join(baseDir, file)));
    } else {
      const relPath = path.join(baseDir, file);
      const parts = relPath.split(path.sep);
      const name = parts.pop();
      const tags = parts;
      
      // 获取最后修改时间 (使用 git log)
      let time = stat.mtimeMs;
      try {
        const gitTimeStr = execSync(`git log -1 --format="%at" -- "${filePath}"`).toString().trim();
        if (gitTimeStr) time = parseInt(gitTimeStr) * 1000;
      } catch (e) {}

      results.push({
        path: 'answers/' + relPath.split(path.sep).join('/'),
        name: name,
        tags: tags,
        size: stat.size,
        time: time
      });
    }
  }
  return results;
}

const files = getFiles(answersDir);
fs.writeFileSync(outputFile, JSON.stringify({ files }, null, 2));
console.log(`成功生成 answers-index.json，共 ${files.length} 个文件。`);
