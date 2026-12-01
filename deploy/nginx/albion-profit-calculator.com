# Public host of the APC rewrite. See docs/DEPLOY.md for the shared includes.
server {
    listen [::]:443 ssl ipv6only=on;
    listen 443 ssl;
    server_name albion-profit-calculator.com;

    ssl_certificate /etc/letsencrypt/live/albion-profit-calculator.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/albion-profit-calculator.com/privkey.pem;
    include /etc/letsencrypt/options-ssl-nginx.conf;
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem;

    include /etc/nginx/snippets/apc-site.conf;

    # Existing integrations still use these read-only endpoints on the old API.
    location ~ ^/api(?:$|/(?:data|average_data|transportations)(?:/|$)) {
        proxy_pass http://127.0.0.1:4000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
    }

    location = /admin-panel {
        return 302 /admin$is_args$args;
    }
}

server {
    listen 80;
    listen [::]:80 default_server;
    server_name albion-profit-calculator.com;

    if ($host = albion-profit-calculator.com) {
        return 301 https://albion-profit-calculator.com$request_uri;
    }

    return 404;
}
