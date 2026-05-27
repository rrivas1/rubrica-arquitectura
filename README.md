# 📒 Rubrica — CRUD con Amazon DynamoDB

Aplicación web full-stack para gestión de contactos, construida con **React + Vite** (frontend) y **Node.js + Express** (backend), usando **Amazon DynamoDB** como base de datos NoSQL en la capa gratuita de AWS.

---

## 🏗️ Arquitectura AWS

```
┌─────────────────────────────────────────────────────────────────┐
│                          AWS (us-east-1)                        │
│                                                                 │
│  ┌─────────────────┐     ┌──────────────────┐                  │
│  │  Amazon S3 +    │     │   EC2 t2.micro   │                  │
│  │  CloudFront     │────▶│   (Node/Express) │                  │
│  │  (Frontend)     │     │   Puerto 3000    │                  │
│  └─────────────────┘     └────────┬─────────┘                  │
│                                   │  AWS SDK v3                 │
│                           ┌───────▼──────────┐                 │
│                           │  Amazon DynamoDB │                 │
│                           │  Tabla: Contactos│                 │
│                           │  PK: contactoId  │                 │
│                           └──────────────────┘                 │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  IAM User (mínimo privilegio)                            │  │
│  │  Política: dynamodb:PutItem, GetItem, Scan,              │  │
│  │            UpdateItem, DeleteItem  → tabla/Contactos     │  │
│  └──────────────────────────────────────────────────────────┘  │
└─────────────────────────────────────────────────────────────────┘
```

### Servicios AWS utilizados (Capa Gratuita)

| Servicio | Uso | Límite gratuito |
|---|---|---|
| **Amazon DynamoDB** | Base de datos NoSQL | 25 GB almacenamiento, 25 WCU/RCU |
| **EC2 t2.micro** | Servidor Node.js/Express | 750 horas/mes |
| **Amazon S3** | Archivos estáticos del frontend | 5 GB, 20k GET, 2k PUT |
| **CloudFront** | CDN para el frontend | 1 TB transferencia/mes |
| **IAM** | Gestión de credenciales | Siempre gratuito |

---

## 📋 Estructura del proyecto

```
proyecto/
├── backend/
│   ├── src/
│   │   ├── config/
│   │   │   └── dynamodb.js          # Cliente AWS SDK v3
│   │   ├── controllers/
│   │   │   └── contactosController.js  # Lógica CRUD DynamoDB
│   │   ├── middleware/
│   │   │   ├── errorHandler.js      # Manejo centralizado de errores
│   │   │   └── validate.js          # Validación y sanitización
│   │   ├── routes/
│   │   │   └── contactos.js         # Rutas REST
│   │   └── index.js                 # Entrada del servidor
│   ├── .env.example
│   └── package.json
│
└── frontend/
    ├── src/
    │   ├── api/
    │   │   └── contactos.js         # Cliente Axios
    │   ├── components/
    │   │   ├── Navbar.jsx
    │   │   ├── ContactoForm.jsx     # Formulario reutilizable
    │   │   └── ConfirmModal.jsx     # Modal de confirmación
    │   ├── pages/
    │   │   ├── ContactosList.jsx    # READ + búsqueda + paginación
    │   │   ├── ContactoCreate.jsx   # CREATE
    │   │   ├── ContactoEdit.jsx     # UPDATE (con pre-carga)
    │   │   └── ContactoDetail.jsx   # READ detalle + DELETE
    │   ├── App.jsx
    │   ├── main.jsx
    │   └── index.css
    ├── .env.example
    └── package.json
```

---

## 🗄️ Diseño de DynamoDB

### Tabla: `Contactos`

| Atributo | Tipo | Descripción |
|---|---|---|
| `contactoId` | String (PK) | UUID v4 — Partition Key |
| `nombre` | String | Nombre completo |
| `email` | String | Correo electrónico |
| `telefono` | String (opcional) | Número de teléfono |
| `empresa` | String (opcional) | Nombre de empresa |
| `notas` | String (opcional) | Notas adicionales |
| `creadoEn` | String | ISO 8601 timestamp |
| `actualizadoEn` | String | ISO 8601 timestamp |

**Por qué solo Partition Key:** el acceso principal es por `contactoId` (GetItem O(1)). Para búsquedas por nombre/email se usa `FilterExpression` sobre Scan, adecuado para la escala de este proyecto. En producción con millones de registros se agregaría un GSI sobre `email`.

---

## 🚀 Instalación local

### Pre-requisitos
- Node.js 20+
- Cuenta AWS con usuario IAM configurado
- Tabla DynamoDB creada (ver pasos abajo)

### 1. Crear tabla DynamoDB en AWS Console

1. Ir a **AWS Console → DynamoDB → Crear tabla**
2. Nombre de tabla: `Contactos`
3. Partition key: `contactoId` (tipo: String)
4. Configuración: **On-demand** (capa gratuita)
5. Clic en **Crear tabla**

### 2. Crear usuario IAM con permisos mínimos

1. Ir a **IAM → Usuarios → Crear usuario**
2. Nombre: `rubrica-app-user`
3. Adjuntar política inline (JSON):

```json
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Action": [
        "dynamodb:PutItem",
        "dynamodb:GetItem",
        "dynamodb:Scan",
        "dynamodb:UpdateItem",
        "dynamodb:DeleteItem"
      ],
      "Resource": "arn:aws:dynamodb:us-east-1:TU_ACCOUNT_ID:table/Contactos"
    }
  ]
}
```

4. Crear **Access Key** (tipo: Application running outside AWS)
5. Guardar `Access Key ID` y `Secret Access Key`

### 3. Backend

```bash
cd backend
cp .env.example .env
# Editar .env con tus credenciales AWS
npm install
npm run dev
```

El servidor corre en `http://localhost:3000`.

Verificar que funciona:
```bash
curl http://localhost:3000/health
```

### 4. Frontend

```bash
cd frontend
cp .env.example .env
# VITE_API_URL=http://localhost:3000/api
npm install
npm run dev
```

El frontend corre en `http://localhost:5173`.

---

## 🌐 Despliegue en AWS

### Backend en EC2 t2.micro

```bash
# 1. Lanzar instancia EC2 t2.micro (Amazon Linux 2023, free tier)
# 2. Conectar via SSH

# Instalar Node.js 20
curl -fsSL https://rpm.nodesource.com/setup_20.x | sudo bash -
sudo yum install -y nodejs

# Clonar repositorio
git clone https://github.com/tu-usuario/rubrica.git
cd rubrica/backend

# Configurar variables de entorno
cp .env.example .env
nano .env   # agregar credenciales AWS

# Instalar dependencias y correr con PM2 (proceso persistente)
npm install
sudo npm install -g pm2
pm2 start src/index.js --name rubrica-api
pm2 startup   # inicia al reiniciar
pm2 save

# Abrir puerto 3000 en Security Group de la instancia
```

> 💡 **Alternativa recomendada:** usar **AWS Elastic Beanstalk** con Node.js platform para despliegue automatizado con health checks.

### Frontend en S3 + CloudFront

```bash
# En tu máquina local
cd frontend
echo "VITE_API_URL=http://TU_EC2_IP:3000/api" > .env
npm run build

# Crear bucket S3 (bloquear acceso público, servir via CloudFront)
aws s3 mb s3://rubrica-frontend-TU_NOMBRE
aws s3 sync dist/ s3://rubrica-frontend-TU_NOMBRE

# Configurar CloudFront distribution apuntando al bucket
# Habilitar HTTPS automático con certificado ACM (gratuito)
```

---

## 🔌 API REST — Endpoints

| Método | Ruta | Descripción |
|---|---|---|
| `GET` | `/health` | Estado del servidor |
| `GET` | `/api/contactos` | Listar contactos (soporta `?search=`, `?limit=`, `?lastKey=`) |
| `POST` | `/api/contactos` | Crear contacto |
| `GET` | `/api/contactos/:id` | Obtener contacto por ID |
| `PUT` | `/api/contactos/:id` | Actualizar contacto |
| `DELETE` | `/api/contactos/:id` | Eliminar contacto |

### Ejemplo: Crear contacto

```bash
curl -X POST http://localhost:3000/api/contactos \
  -H "Content-Type: application/json" \
  -d '{
    "nombre": "María García",
    "email": "maria@ejemplo.com",
    "telefono": "+57 300 123 4567",
    "empresa": "Acme Corp"
  }'
```

Respuesta:
```json
{
  "success": true,
  "message": "Contacto creado exitosamente.",
  "data": {
    "contactoId": "550e8400-e29b-41d4-a716-446655440000",
    "nombre": "María García",
    "email": "maria@ejemplo.com",
    "telefono": "+57 300 123 4567",
    "empresa": "Acme Corp",
    "creadoEn": "2026-05-27T00:00:00.000Z",
    "actualizadoEn": "2026-05-27T00:00:00.000Z"
  }
}
```

---

## 🔒 Seguridad implementada

- **Credenciales IAM en variables de entorno** — nunca en el código fuente
- **Principio de mínimo privilegio** — política IAM solo con las 5 acciones DynamoDB necesarias, restringida a la tabla específica
- **Validación de entradas** — regex y longitud máxima en backend y frontend (yup)
- **Sanitización** — eliminación de `<>` en strings para prevenir XSS
- **ConditionExpression en DynamoDB** — evita sobreescritura accidental y da feedback claro al usuario
- **Cabeceras de seguridad HTTP** — `X-Content-Type-Options`, `X-Frame-Options`, `X-XSS-Protection`
- **CORS restrictivo** — solo el origen del frontend puede acceder a la API
- **Body size limit** — máximo 10kb por request

---

## 🏆 Decisiones técnicas

| Decisión | Justificación |
|---|---|
| **DynamoDB On-Demand** | Escala automáticamente; dentro de capa gratuita (25 WCU/RCU); no requiere planificación de capacidad |
| **AWS SDK v3 (@aws-sdk/lib-dynamodb)** | `DynamoDBDocumentClient` maneja tipos JS nativos automáticamente, reduce código repetitivo |
| **UUID v4 como PK** | Distribución uniforme de partition keys (evita hot partitions); globally unique sin necesidad de secuencia |
| **Paginación con LastEvaluatedKey** | Patrón nativo de DynamoDB; evita cargar toda la tabla en memoria |
| **React Hook Form + Yup** | Validación declarativa con bajo re-render; integración directa con schemas de validación |
| **Express con ES Modules** | `"type": "module"` en package.json; consistencia de sintaxis con el frontend |

---

## 👥 Equipo

| Nombre | Rol |
|---|---|
| — | Backend (Node.js + DynamoDB) |
| — | Frontend (React + Vite) |

---

*Proyecto académico — Actividad Práctica 30% | Amazon DynamoDB + AWS Free Tier*
