// Fake Claude Messages API for tests. Reads a marker hidden after the image data
// ("WINNER:A", "WINNER:B", "FAIL") and answers like Claude would, so tests never
// call the real API or spend money.
import http from 'node:http';

const PORT = Number(process.env.MOCK_CLAUDE_PORT || 3199);

http
  .createServer((req, res) => {
    if (req.method === 'GET') return res.end('ok');
    let body = '';
    req.on('data', (c) => (body += c));
    req.on('end', () => {
      let r;
      try { r = JSON.parse(body); } catch { res.statusCode = 400; return res.end('bad json'); }
      const images = r.messages.flatMap((m) => m.content).filter((b) => b.type === 'image');
      const bytes = images.map((b) => Buffer.from(b.source.data, 'base64').toString('latin1')).join('');
      if (bytes.includes('FAIL')) { res.statusCode = 529; return res.end(JSON.stringify({ type: 'error', error: { type: 'overloaded_error', message: 'Overloaded' } })); }
      if (req.url !== '/v1/messages' || !r.output_config?.format?.schema || !String(r.model).startsWith('claude-')) {
        res.statusCode = 400;
        return res.end(JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', message: 'mock: unexpected request' } }));
      }
      const intro = r.messages[0].content[0].text;
      const a = /Player A gamertag: (.*)/.exec(intro)[1];
      const b = /Player B gamertag: (.*)/.exec(intro)[1];
      const winner = bytes.includes('WINNER:A') ? 'A' : bytes.includes('WINNER:B') ? 'B' : 'unclear';
      const verdict = {
        winner,
        confidence: winner === 'unclear' ? 'low' : 'high',
        score: winner === 'unclear' ? '' : '50-42',
        gamertags_seen: [a, b],
        reason: winner === 'unclear' ? 'No final scoreboard is visible.' : `Final scoreboard shows ${winner === 'A' ? a : b} on top, 50-42 (mock read of ${images.length} image(s)).`,
      };
      res.setHeader('content-type', 'application/json');
      res.end(JSON.stringify({
        id: 'msg_mock', type: 'message', role: 'assistant', model: r.model, stop_reason: 'end_turn', stop_sequence: null,
        content: [{ type: 'text', text: JSON.stringify(verdict) }],
        usage: { input_tokens: 1600 * images.length, output_tokens: 80 },
      }));
    });
  })
  .listen(PORT, () => console.log(`mock claude on ${PORT}`));
