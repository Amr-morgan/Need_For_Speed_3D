import { readFileSync, writeFileSync } from 'node:fs';
const read = (path) => readFileSync('dist/' + path, 'utf8');
const data = (file, mime) =>
  'data:' + mime + ';base64,' + readFileSync('dist/' + file).toString('base64');
const html = read('index.html')
  .replace('/favicon.svg', data('favicon.svg', 'image/svg+xml'))
  .replace(
    /<script.*?src="\/(.*?)"><\/script>/,
    (_, f) => '<script type="module">' + read(f).replaceAll('</script', '<\\/script') + '</script>',
  )
  .replace(
    /<link rel="stylesheet".*?href="\/(.*?)">/,
    (_, f) =>
      '<style>' +
      read(f).replace(
        /url\(\/(.*?)\)/g,
        (_, font) => 'url(' + data(font, 'font/' + font.split('.').pop()) + ')',
      ) +
      '</style>',
  );
const license = ['three', '@fontsource/barlow', '@fontsource/barlow-condensed']
  .map((pkg) => readFileSync('node_modules/' + pkg + '/LICENSE', 'utf8'))
  .join('\n');
writeFileSync('Play.html', html + '\n<!--\n' + license + '\n-->\n');
