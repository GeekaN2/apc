# Dev host of the APC rewrite. See docs/DEPLOY.md for the shared includes.
server {
    listen [::]:443 ssl;
    listen 443 ssl;
    server_name dev.albion-profit-calculator.com;

    ssl_certificate /etc/letsencrypt/live/dev.albion-profit-calculator.com/fullchain.pem; # managed by Certbot
    ssl_certificate_key /etc/letsencrypt/live/dev.albion-profit-calculator.com/privkey.pem; # managed by Certbot
    include /etc/letsencrypt/options-ssl-nginx.conf; # managed by Certbot
    ssl_dhparam /etc/letsencrypt/ssl-dhparams.pem; # managed by Certbot

    include /etc/nginx/snippets/apc-site.conf;
}

server {
    listen 80;
    listen [::]:80;
    server_name dev.albion-profit-calculator.com;

    return 301 https://$host$request_uri;
}
