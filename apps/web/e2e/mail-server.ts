import { createServer } from 'node:http';

/**
 * Stands in for Resend during the e2e tests: POST /emails keeps an email as
 * the API sends it, GET /emails lists them all.
 */
const emails: unknown[] = [];

createServer((request, response) => {
  response.setHeader('content-type', 'application/json');
  if (request.method !== 'POST') {
    response.end(JSON.stringify(emails));
    return;
  }
  let body = '';
  request.on('data', (chunk) => (body += chunk));
  request.on('end', () => {
    emails.push(JSON.parse(body));
    response.end(JSON.stringify({ id: String(emails.length) }));
  });
}).listen(Number(process.env.PORT));
