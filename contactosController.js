import {
  PutCommand,
  GetCommand,
  ScanCommand,
  UpdateCommand,
  DeleteCommand,
  QueryCommand,
} from "@aws-sdk/lib-dynamodb";
import { v4 as uuidv4 } from "uuid";
import { docClient, TABLE_NAME } from "../config/dynamodb.js";

// ─── CREATE ─────────────────────────────────────────────────────────────────

/**
 * POST /api/contactos
 * Crea un nuevo contacto en DynamoDB.
 * Genera un UUID como clave primaria (contactoId).
 */
export const crearContacto = async (req, res, next) => {
  try {
    const { nombre, email, telefono, empresa, notas } = req.body;

    const contacto = {
      contactoId: uuidv4(),
      nombre,
      email,
      telefono: telefono || null,
      empresa: empresa || null,
      notas: notas || null,
      creadoEn: new Date().toISOString(),
      actualizadoEn: new Date().toISOString(),
    };

    // ConditionExpression asegura que no exista un ítem con el mismo ID
    await docClient.send(
      new PutCommand({
        TableName: TABLE_NAME,
        Item: contacto,
        ConditionExpression: "attribute_not_exists(contactoId)",
      })
    );

    res.status(201).json({
      success: true,
      message: "Contacto creado exitosamente.",
      data: contacto,
    });
  } catch (err) {
    next(err);
  }
};

// ─── READ ALL ────────────────────────────────────────────────────────────────

/**
 * GET /api/contactos
 * Lista todos los contactos. Soporta búsqueda por nombre/email y paginación.
 * Query params: search, limit, lastKey
 */
export const listarContactos = async (req, res, next) => {
  try {
    const { search, limit = 20, lastKey } = req.query;
    const pageLimit = Math.min(parseInt(limit, 10) || 20, 100);

    const params = {
      TableName: TABLE_NAME,
      Limit: pageLimit,
    };

    // Paginación con ExclusiveStartKey
    if (lastKey) {
      try {
        params.ExclusiveStartKey = JSON.parse(
          Buffer.from(lastKey, "base64").toString("utf-8")
        );
      } catch {
        return res.status(400).json({ success: false, error: "lastKey inválido." });
      }
    }

    // Filtro de búsqueda (FilterExpression sobre nombre o email)
    if (search && search.trim().length > 0) {
      const term = search.trim().toLowerCase();
      params.FilterExpression =
        "contains(#nombre, :term) OR contains(email, :term)";
      params.ExpressionAttributeNames = { "#nombre": "nombre" };
      params.ExpressionAttributeValues = { ":term": term };
    }

    const result = await docClient.send(new ScanCommand(params));

    // Cursor de paginación codificado en base64
    const nextKey = result.LastEvaluatedKey
      ? Buffer.from(JSON.stringify(result.LastEvaluatedKey)).toString("base64")
      : null;

    res.json({
      success: true,
      data: result.Items || [],
      count: result.Count,
      nextKey,
    });
  } catch (err) {
    next(err);
  }
};

// ─── READ ONE ────────────────────────────────────────────────────────────────

/**
 * GET /api/contactos/:id
 * Obtiene un contacto por su ID (partition key).
 */
export const obtenerContacto = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await docClient.send(
      new GetCommand({
        TableName: TABLE_NAME,
        Key: { contactoId: id },
      })
    );

    if (!result.Item) {
      return res.status(404).json({
        success: false,
        error: "Contacto no encontrado.",
      });
    }

    res.json({ success: true, data: result.Item });
  } catch (err) {
    next(err);
  }
};

// ─── UPDATE ──────────────────────────────────────────────────────────────────

/**
 * PUT /api/contactos/:id
 * Actualiza un contacto existente. Solo actualiza los campos enviados.
 * Usa ConditionExpression para verificar existencia antes de actualizar.
 */
export const actualizarContacto = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { nombre, email, telefono, empresa, notas } = req.body;

    // Construir expresión de actualización dinámicamente
    const updateParts = [];
    const expressionValues = {};
    const expressionNames = {};

    if (nombre !== undefined) {
      updateParts.push("#nombre = :nombre");
      expressionNames["#nombre"] = "nombre";
      expressionValues[":nombre"] = nombre;
    }
    if (email !== undefined) {
      updateParts.push("email = :email");
      expressionValues[":email"] = email;
    }
    if (telefono !== undefined) {
      updateParts.push("telefono = :telefono");
      expressionValues[":telefono"] = telefono;
    }
    if (empresa !== undefined) {
      updateParts.push("empresa = :empresa");
      expressionValues[":empresa"] = empresa;
    }
    if (notas !== undefined) {
      updateParts.push("notas = :notas");
      expressionValues[":notas"] = notas;
    }

    if (updateParts.length === 0) {
      return res.status(400).json({
        success: false,
        error: "No se proporcionaron campos para actualizar.",
      });
    }

    // Siempre actualizar timestamp
    updateParts.push("actualizadoEn = :actualizadoEn");
    expressionValues[":actualizadoEn"] = new Date().toISOString();

    const result = await docClient.send(
      new UpdateCommand({
        TableName: TABLE_NAME,
        Key: { contactoId: id },
        UpdateExpression: `SET ${updateParts.join(", ")}`,
        ExpressionAttributeValues: expressionValues,
        ExpressionAttributeNames:
          Object.keys(expressionNames).length > 0 ? expressionNames : undefined,
        // Verifica que el ítem exista antes de actualizar
        ConditionExpression: "attribute_exists(contactoId)",
        ReturnValues: "ALL_NEW",
      })
    );

    res.json({
      success: true,
      message: "Contacto actualizado exitosamente.",
      data: result.Attributes,
    });
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      return res.status(404).json({
        success: false,
        error: "Contacto no encontrado.",
      });
    }
    next(err);
  }
};

// ─── DELETE ──────────────────────────────────────────────────────────────────

/**
 * DELETE /api/contactos/:id
 * Elimina un contacto por ID.
 * Verifica existencia antes de eliminar para dar feedback claro.
 */
export const eliminarContacto = async (req, res, next) => {
  try {
    const { id } = req.params;

    const result = await docClient.send(
      new DeleteCommand({
        TableName: TABLE_NAME,
        Key: { contactoId: id },
        ConditionExpression: "attribute_exists(contactoId)",
        ReturnValues: "ALL_OLD",
      })
    );

    res.json({
      success: true,
      message: "Contacto eliminado exitosamente.",
      data: result.Attributes,
    });
  } catch (err) {
    if (err.name === "ConditionalCheckFailedException") {
      return res.status(404).json({
        success: false,
        error: "Contacto no encontrado.",
      });
    }
    next(err);
  }
};
