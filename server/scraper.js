const Parser = require('rss-parser');
const parser = new Parser();

async function getCourses(tag) {
  const feed = await parser.parseURL('https://www.classcentral.com/collection/free-online-certificates/rss');
  return feed.items
    .filter(item => item.title.toLowerCase().includes(tag.toLowerCase()))
    .slice(0, 10);
}

module.exports = { getCourses };
