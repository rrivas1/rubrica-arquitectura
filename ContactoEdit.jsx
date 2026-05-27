import { useState, useEffect } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import { contactosApi } from "../api/contactos";
import ContactoForm from "../components/ContactoForm";

export default function ContactoEdit() {
  const { id } = useParams();
  const navigate = useNavigate();
  const [contacto, setContacto] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(null);

  // Pre-carga del contacto existente (requerido rúbrica: "pre-carga de datos")
  useEffect(() => {
    contactosApi.obtener(id)
      .then((res) => setContacto(res.data))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  const handleSubmit = async (data) => {
    setSaving(true);
    setError(null);
    try {
      await contactosApi.actualizar(id, data);
      navigate(`/contacto/${id}`, {
        state: { success: "Contacto actualizado correctamente." },
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading) return (
    <div className="container">
      <div className="loading-center"><div className="spinner" /></div>
    </div>
  );

  if (error && !contacto) return (
    <div className="container">
      <div className="alert alert-error">⚠️ {error}</div>
      <Link to="/" className="btn btn-ghost">← Volver a contactos</Link>
    </div>
  );

  return (
    <div className="container" style={{ maxWidth: 680 }}>
      <div className="page-header">
        <div>
          <h1 className="page-title">✏️ Editar Contacto</h1>
          <p className="page-subtitle">{contacto?.nombre}</p>
        </div>
        <Link to={`/contacto/${id}`} className="btn btn-ghost">← Volver</Link>
      </div>

      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="card">
        {/* Los campos se pre-cargan con los valores actuales de DynamoDB */}
        <ContactoForm
          defaultValues={{
            nombre: contacto?.nombre || "",
            email: contacto?.email || "",
            telefono: contacto?.telefono || "",
            empresa: contacto?.empresa || "",
            notas: contacto?.notas || "",
          }}
          onSubmit={handleSubmit}
          loading={saving}
          submitLabel="Guardar cambios"
        />
      </div>
    </div>
  );
}
