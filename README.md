# 200 Deposits — Backend

API REST do desafio financeiro dos 200 depósitos, construída com Node.js, Express e SQLite.

---

## Tecnologias

| Tecnologia | Versão | Uso |
|---|---|---|
| Node.js | ≥ 18 | Runtime |
| Express | ^4.18 | Framework HTTP |
| Sequelize | ^6.35 | ORM |
| SQLite3 | ^5.1 | Banco de dados |
| JSON Web Token | ^9.0 | Autenticação |
| bcryptjs | ^2.4 | Hash de senhas |
| uuid | ^9.0 | Geração de IDs e tokens |
| dotenv | ^16.3 | Variáveis de ambiente |
| nodemon | ^3.0 | Hot reload (dev) |

---

## Estrutura de Pastas

```
backend/
├── src/
│   ├── app.js                    # Entry point, configuração Express
│   ├── config/
│   │   └── database.js           # Conexão Sequelize/SQLite
│   ├── controllers/
│   │   ├── authController.js     # Register, Login, Me
│   │   ├── spreadsheetController.js
│   │   └── depositController.js
│   ├── middleware/
│   │   └── auth.js               # Middleware JWT (authenticate)
│   ├── models/
│   │   ├── index.js              # Associações e syncDatabase
│   │   ├── User.js
│   │   ├── Spreadsheet.js
│   │   ├── SpreadsheetMember.js
│   │   └── Deposit.js
│   └── routes/
│       ├── auth.js
│       ├── spreadsheets.js
│       └── deposits.js
├── database.sqlite               # Gerado automaticamente na primeira execução
├── .env                          # Variáveis de ambiente (não versionar)
└── package.json
```

---

## Instalação e Execução

```bash
# 1. Instalar dependências
npm install

# 2. Criar o arquivo de variáveis de ambiente
cp .env.example .env
# Edite o .env com suas configurações

# 3. Desenvolvimento (hot reload)
npm run dev

# 4. Produção
npm start
```

O servidor sobe em `http://localhost:3001`

Health check: `GET http://localhost:3001/api/health`

> O banco de dados SQLite é criado e sincronizado automaticamente na primeira execução.

---

## Variáveis de Ambiente

Crie o arquivo `.env` na raiz da pasta `backend/`:

```env
# Porta do servidor (padrão: 3000)
PORT=3001

# Segredo para assinar os tokens JWT — use uma string longa e aleatória em produção
JWT_SECRET=sua_chave_secreta_aqui

# Validade do token JWT
JWT_EXPIRES_IN=7d

# Caminho para o arquivo SQLite (opcional — padrão: backend/database.sqlite)
DB_PATH=./database.sqlite

# Origem permitida para CORS
CORS_ORIGIN=http://localhost:4200
```

---

## Modelos de Dados

```
User
├── id          UUID (PK)
├── name        STRING (2–100 chars)
├── email       STRING (único)
├── password    STRING (hash bcrypt)
├── avatar      STRING (nullable)
└── createdAt   DATETIME

Spreadsheet
├── id          UUID (PK)
├── name        STRING
├── description STRING (nullable)
├── ownerId     UUID (FK → User)
├── shareToken  UUID (único — usado no link de convite)
├── isActive    BOOLEAN (default: true)
└── createdAt   DATETIME

SpreadsheetMember  (tabela pivô)
├── id             UUID (PK)
├── spreadsheetId  UUID (FK → Spreadsheet)
├── userId         UUID (FK → User)
├── role           ENUM: owner | editor | viewer
└── joinedAt       DATETIME

Deposit
├── id             UUID (PK)
├── spreadsheetId  UUID (FK → Spreadsheet)
├── userId         UUID (FK → User)
├── slotNumber     INTEGER (1–200, único por planilha)
├── amount         DECIMAL (= slotNumber em reais)
├── note           STRING (nullable)
├── status         ENUM: completed | pending
└── createdAt      DATETIME
```

**Relacionamentos:**
- `User` 1:N `Spreadsheet` (ownership)
- `User` N:M `Spreadsheet` via `SpreadsheetMember`
- `Spreadsheet` 1:N `Deposit`
- `User` 1:N `Deposit`

---

## API Reference

> Rotas marcadas com 🔒 exigem o header:
> `Authorization: Bearer <token>`

### Autenticação

#### `POST /api/auth/register`
Cria um novo usuário.

**Body:**
```json
{
  "name": "João Silva",
  "email": "joao@email.com",
  "password": "minimo6"
}
```

**Resposta 201:**
```json
{
  "message": "User registered successfully.",
  "token": "<jwt>",
  "user": { "id", "name", "email", "avatar", "createdAt" }
}
```

---

#### `POST /api/auth/login`
Autentica um usuário existente.

**Body:**
```json
{
  "email": "joao@email.com",
  "password": "minimo6"
}
```

**Resposta 200:**
```json
{
  "message": "Login successful.",
  "token": "<jwt>",
  "user": { "id", "name", "email", "avatar", "createdAt" }
}
```

---

#### `GET /api/auth/me` 🔒
Retorna os dados do usuário autenticado.

**Resposta 200:**
```json
{
  "user": { "id", "name", "email", "avatar", "createdAt" }
}
```

---

### Planilhas

#### `GET /api/spreadsheets` 🔒
Lista todas as planilhas das quais o usuário é membro.

**Resposta 200:**
```json
{
  "spreadsheets": [
    {
      "id", "name", "description", "shareToken", "isActive", "createdAt",
      "owner": { "id", "name", "email", "avatar" },
      "role": "owner | editor | viewer",
      "joinedAt",
      "stats": { "depositCount", "totalDeposited", "goal": 20100, "slotsRemaining" }
    }
  ]
}
```

---

#### `POST /api/spreadsheets` 🔒
Cria uma nova planilha. O criador vira automaticamente `owner`.

**Body:**
```json
{
  "name": "Meu Desafio 2024",
  "description": "Opcional"
}
```

**Resposta 201:**
```json
{
  "message": "Spreadsheet created successfully.",
  "spreadsheet": { "id", "name", "description", "shareToken", "isActive", "createdAt", "ownerId", "role": "owner" }
}
```

---

#### `GET /api/spreadsheets/:id` 🔒
Retorna uma planilha específica. Apenas membros têm acesso.

---

#### `PUT /api/spreadsheets/:id` 🔒
Atualiza nome, descrição ou status da planilha. Somente `owner`.

**Body:**
```json
{
  "name": "Novo nome",
  "description": "Nova descrição",
  "isActive": true
}
```

---

#### `DELETE /api/spreadsheets/:id` 🔒
Soft-delete — define `isActive: false`. Somente `owner`.

---

#### `POST /api/spreadsheets/join` 🔒
Entra em uma planilha via token de convite.

**Body:**
```json
{
  "shareToken": "uuid-do-token"
}
```

**Resposta 200:**
```json
{
  "message": "Successfully joined the spreadsheet.",
  "spreadsheet": { "id", "name", "owner", "role": "editor", "joinedAt" }
}
```

---

#### `GET /api/spreadsheets/:id/members` 🔒
Lista os membros da planilha.

**Resposta 200:**
```json
{
  "members": [
    {
      "id", "role", "joinedAt",
      "user": { "id", "name", "email", "avatar" }
    }
  ]
}
```

---

#### `DELETE /api/spreadsheets/:id/members/:userId` 🔒
Remove um membro. Somente `owner`. Owner não pode remover a si mesmo.

---

### Depósitos

#### `GET /api/spreadsheets/:spreadsheetId/deposits` 🔒
Lista todos os depósitos de uma planilha.

**Resposta 200:**
```json
{
  "deposits": [
    {
      "id", "slotNumber", "amount", "note", "status", "createdAt",
      "user": { "id", "name", "email", "avatar" }
    }
  ],
  "stats": {
    "totalSlots": 200,
    "filledSlots", "remainingSlots",
    "totalDeposited", "goal": 20100, "progressPercent"
  }
}
```

---

#### `POST /api/spreadsheets/:spreadsheetId/deposits` 🔒
Cria um depósito. O valor é igual ao número do slot (slot 50 = R$50,00).

**Body:**
```json
{
  "slotNumber": 50,
  "note": "Observação opcional",
  "status": "completed"
}
```

**Regras:**
- `slotNumber` entre 1 e 200
- Cada slot só pode ser preenchido uma vez por planilha
- `viewers` não podem criar depósitos

---

#### `PUT /api/spreadsheets/:spreadsheetId/deposits/:depositId` 🔒
Atualiza `note` ou `status` de um depósito. `viewers` não podem atualizar.

**Body:**
```json
{
  "note": "Nova observação",
  "status": "pending"
}
```

---

#### `DELETE /api/spreadsheets/:spreadsheetId/deposits/:depositId` 🔒
Remove um depósito. `viewers` não podem deletar.
