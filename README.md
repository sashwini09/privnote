

\# PrivNote – Your Thoughts. Your Space. Your Security.



PrivNote is a secure notes web application built using Cloudflare Workers and Cloudflare D1. It allows users to create, manage, and organize personal notes through a simple diary-inspired interface.



\## Features



\- User registration and login

\- Password hashing using PBKDF2

\- Secure session management

\- Create, edit, and delete notes

\- Mark notes as favourites

\- Customize note colours

\- User-specific note access

\- Input validation

\- Logout and session invalidation



\## Technology Stack



\- JavaScript

\- HTML

\- CSS

\- Cloudflare Workers

\- Cloudflare D1 (SQLite)

\- Wrangler



\## Security Implementation



\- Password hashing with PBKDF2 and SHA-256

\- Random salt generation

\- Cryptographically secure session tokens

\- SHA-256 hashed session token storage

\- HttpOnly, Secure, SameSite cookie attributes

\- Prepared SQL statements

\- Server-side ownership checks

\- Input validation

\- Content Security Policy and security headers

\- Request Origin validation



\## Project Structure



```text

privnote-app/

├── migrations/

├── public/

├── src/

│   ├── utils/

│   └── index.js

├── test/

├── .gitignore

├── package.json

└── wrangler.jsonc

```



\## Local Setup



1\. Clone the repository.

2\. Install dependencies:



&#x20;  ```bash

&#x20;  npm install

&#x20;  ```



3\. Configure your Cloudflare D1 database and local environment.

4\. Apply the database migrations.

5\. Start the local development server:



&#x20;  ```bash

&#x20;  npx wrangler dev

&#x20;  ```



\## Project Status



Core note-management and authentication features are implemented. Security testing and further improvements are ongoing.



\## Author



Ashwini Shinde



GitHub: https://github.com/sashwini09



