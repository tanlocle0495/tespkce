const crypto = require('crypto');

// In-memory storage
const authCodes = new Map();
const tokens = new Map();

// Generate random code
function generateCode() {
    return crypto.randomBytes(32).toString('hex');
}

// Generate random token
function generateToken() {
    return crypto.randomBytes(64).toString('hex');
}

// Base64 URL encode
function base64UrlEncode(buffer) {
    return buffer.toString('base64')
        .replace(/\+/g, '-')
        .replace(/\//g, '_')
        .replace(/=/g, '');
}

// Verify PKCE code challenge
function verifyCodeChallenge(verifier, challenge, method) {
    if (method === 'plain') {
        return verifier === challenge;
    }
    // S256
    const hash = crypto.createHash('sha256').update(verifier).digest();
    const computed = base64UrlEncode(hash);
    console.log(`[PKCE] Computed challenge from verifier: ${computed}`);
    console.log(`[PKCE] Expected challenge: ${challenge}`);
    return computed === challenge;
}

// Parse request body
function parseBody(req) {
    return new Promise((resolve) => {
        let body = '';
        req.on('data', chunk => body += chunk);
        req.on('end', () => {
            try {
                // Try JSON first
                if (req.headers['content-type']?.includes('application/json')) {
                    resolve(JSON.parse(body));
                } else {
                    // Form data
                    const params = new URLSearchParams(body);
                    const obj = {};
                    for (const [key, value] of params) {
                        obj[key] = value;
                    }
                    resolve(obj);
                }
            } catch (e) {
                resolve({});
            }
        });
    });
}

// Send JSON response
function json(res, data, status = 200) {
    res.writeHead(status, {
        'Content-Type': 'application/json',
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
        'Access-Control-Allow-Headers': 'Content-Type'
    });
    res.end(JSON.stringify(data));
}

// Send HTML response
function html(res, content, status = 200) {
    res.writeHead(status, {
        'Content-Type': 'text/html; charset=utf-8',
        'Access-Control-Allow-Origin': '*'
    });
    res.end(content);
}

module.exports = {
    authCodes,
    tokens,
    generateCode,
    generateToken,
    base64UrlEncode,
    verifyCodeChallenge,
    parseBody,
    json,
    html
};
