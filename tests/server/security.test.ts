import { expect, it } from 'vitest'
import { safeTheoryHtml, safeLinkUrl } from '../../server/utils/safeHtml'
it('removes executable markup while preserving tables and image sizing',()=>{
  const html=safeTheoryHtml('<p style="text-align:center;position:fixed">Правило<script>alert(1)</script></p><img src="/files/test" width="300" style="width:300px" onerror="alert(1)"><a href="jav&#97;script:alert(1)" target="_blank">ссылка</a><iframe src="https://example.com"></iframe><table><tr><td colspan="2">А</td></tr></table>')
  expect(html).not.toMatch(/script|onerror|iframe|position:fixed/)
  expect(html).toContain('width="300"');expect(html).toContain('colspan="2"');expect(html).toContain('text-align:center')
  expect(html).toContain('noopener noreferrer')
})
it('is idempotent and rejects data and protocol-relative resources',()=>{
  const html=safeTheoryHtml('<img src="data:image/svg+xml,test"><img src="//evil.test/x"><p>Обычный текст &amp; пример</p>')
  expect(html).not.toMatch(/data:|evil/)
  expect(safeTheoryHtml(html)).toBe(html)
})
it('rejects executable and malformed links',()=>{
  for(const url of ['javascript:alert(1)','data:text/html,example','//foreign.test',{},null])expect(safeLinkUrl(url)).toBe('')
  for(const url of ['https://example.com','/files/example','mailto:teacher@example.com'])expect(safeLinkUrl(url)).toBe(url)
})
it('relative links stay on this site: backslash and control characters cannot point to another host', () => {
  for (const url of ['/\\evil.test', '/\\/evil.test', '/\t/evil.test', '\\\\evil.test']) expect(safeLinkUrl(url)).toBe('')
  for (const url of ['/files/a?b=1#c', '/s/abc']) expect(safeLinkUrl(url)).toBe(url)
})
