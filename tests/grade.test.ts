import test from 'node:test';
import assert from 'node:assert/strict';
import { parseArxivXml, parseGradeResponse } from '../src/lib/grade';

test('parseArxivXml: decodes named and numeric XML entities in a single pass', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<feed xmlns="http://www.w3.org/2005/Atom">
  <entry xml:lang="en">
    <id>http://arxiv.org/abs/2501.01234v2</id>
    <published>2025-01-10T12:00:00Z</published>
    <title>R&amp;D on Vision-Language Models: p &lt; 0.05 &amp;amp;lt; &quot;quoted&quot; &#39;test&#39;</title>
    <summary>We show x &gt; y and compare A&#x2013;B across tasks.</summary>
    <author><name>O&#39;Brien, Alice &amp; Co.</name></author>
  </entry>
</feed>`;

  const papers = parseArxivXml(xml);
  assert.equal(papers.length, 1);
  assert.equal(papers[0].arxivId, '2501.01234');
  assert.equal(
    papers[0].title,
    'R&D on Vision-Language Models: p < 0.05 &amp;lt; "quoted" \'test\''
  );
  assert.equal(papers[0].abstract, 'We show x > y and compare A\u2013B across tasks.');
  assert.deepEqual(papers[0].authors, ["O'Brien, Alice & Co."]);
});

test('parseArxivXml: handles legacy IDs containing v and missing /abs/ segment', () => {
  const xml = `<feed>
  <entry>
    <id>http://arxiv.org/abs/cs/0701001v3</id>
    <title>Legacy Paper</title>
  </entry>
  <entry>
    <id>http://arxiv.org/abs/hep-th/9901001</id>
    <title>Unversioned Legacy Paper</title>
  </entry>
  <entry>
    <id>https://example.org/not-arxiv/v1</id>
    <title>Non-arXiv URL</title>
  </entry>
</feed>`;

  const papers = parseArxivXml(xml);
  assert.equal(papers.length, 3);
  assert.equal(papers[0].arxivId, 'cs/0701001');
  assert.equal(papers[1].arxivId, 'hep-th/9901001');
  assert.equal(papers[2].arxivId, '');
});

test('parseArxivXml: handles empty or tag-less entries with defaults', () => {
  const papers = parseArxivXml('<feed><entry></entry></feed>');
  assert.deepEqual(papers, [
    {
      title: 'Unknown Title',
      abstract: 'No Abstract',
      authors: [],
      published: '',
      url: '',
      arxivId: '',
    },
  ]);
});

test('parseGradeResponse: accepts valid ratings case-insensitively', () => {
  assert.deepEqual(
    parseGradeResponse('{"rating":"correct","reason":" Directly answers the question. "}'),
    { rating: 'CORRECT', reason: 'Directly answers the question.' }
  );
  assert.deepEqual(
    parseGradeResponse('{"rating":"INCORRECT","reason":"Off topic."}'),
    { rating: 'INCORRECT', reason: 'Off topic.' }
  );
});

test('parseGradeResponse: defaults invalid ratings, non-string reasons, and bad JSON to AMBIGUOUS', () => {
  assert.deepEqual(
    parseGradeResponse('{"rating":"MAYBE","reason":"Unsure"}'),
    { rating: 'AMBIGUOUS', reason: 'Unsure' }
  );
  assert.deepEqual(
    parseGradeResponse('{"rating":"CORRECT","reason":123}'),
    { rating: 'CORRECT', reason: 'No reason provided.' }
  );
  assert.equal(parseGradeResponse('["CORRECT"]').rating, 'AMBIGUOUS');
  assert.equal(parseGradeResponse('null').rating, 'AMBIGUOUS');
  assert.equal(parseGradeResponse('{not-json').rating, 'AMBIGUOUS');
});
