import "dotenv/config";
import express from "express";
import cors from "cors";
import contactosRoutes from "./routes/contactos.js";
import { errorHandler } from "./middleware/errorHandler.js";

const app = express();
const PORT = process.env.PORT || 3000;

// ─── Middlewares globales ─────────────────────────────────────────────────────

app.use(
  cors({
    origin: process.env.FRONTEND_URL || "http://localhost:5173",
    methods: ["GET", "POST", "PUT", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  })
);

app.use(express.json({ limit: "10kb" })); // limita tamaño del body
app.use(express.urlencoded({ extended: true }));

// Cabeceras de seguridad básicas
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  next();
});

// ─── Rutas ────────────────────────────────────────────────────────────────────

app.get("/health", (req, res) => {
  res.json({
    status: "ok",
    service: "Rubrica CRUD API",
    timestamp: new Date().toISOString(),
    region: process.env.AWS_REGION || "us-east-1",
    table: process.env.DYNAMODB_TABLE_NAME || "Contactos",
  });
});

app.use("/api/contactos", contactosRoutes);

// Ruta no encontrada
app.use((req, res) => {
  res.status(404).json({ success: false, error: "Ruta no encontrada." });
});

// ─── Manejador de errores centralizado ───────────────────────────────────────
app.use(errorHandler);

// ─── Inicio del servidor ──────────────────────────────────────────────────────
app.listen(PORT, () => {
  console.log(`✅ Servidor corriendo en http://localhost:${PORT}`);
  console.log(`🗄️  DynamoDB tabla: ${process.env.DYNAMODB_TABLE_NAME || "Contactos"}`);
  console.log(`🌍 Región AWS: ${process.env.AWS_REGION || "us-east-1"}`);
  console.log(`🔗 CORS habilitado para: ${process.env.FRONTEND_URL || "http://localhost:5173"}`);
});
