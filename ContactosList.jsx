import { useState, useEffect, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import { contactosApi } from "../api/contactos";
import ConfirmModal from "../components/ConfirmModal";

export default function ContactosList() {
  const [contactos, setContactos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [search, setSearch] = useState("");
  const [searchInput, setSearchInput] = useState("");
  const [nextKey, setNextKey] = useState(null);
  const [keys, setKeys] = useState([]); // historial para paginación hacia atrás
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [successMsg, setSuccessMsg] = useState(null);

  const navigate = useNavigate();

  const fetchContactos = useCallback(async (lastKey = null) => {
    setLoading(true);
    setError(null);
    try {
      const params = { limit: 10 };
      if (search) params.search = search;
      if (lastKey) params.lastKey = lastKey;
      const res = await contactosApi.listar(params);
      setContactos(res.data);
      setNextKey(res.nextKey || null);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    setKeys([]);
    fetchContactos();
  }, [fetchContactos]);

  const handleSearch = (e) => {
    e.preventDefault();
    setSearch(searchInput.trim());
  };

  const handleNextPage = () => {
    if (!nextKey) return;
    setKeys((prev) => [...prev, nextKey]);
    fetchContactos(nextKey);
  };

  const handlePrevPage = () => {
    const prev = [...keys];
    prev.pop();
    const prevKey = prev.length > 0 ? prev[prev.length - 1] : null;
    setKeys(prev);
    fetchContactos(prevKey);
  };

  const confirmDelete = (contacto) => setDeleteTarget(contacto);

  const handleDelete = async () => {
    setDeleteLoading(true);
    try {
      await contactosApi.eliminar(deleteTarget.contactoId);
      setDeleteTarget(null);
      setSuccessMsg(`✅ "${deleteTarget.nombre}" eliminado correctamente.`);
      setTimeout(() => setSuccessMsg(null), 3000);
      fetchContactos();
    } catch (err) {
      setError(err.message);
    } finally {
      setDeleteLoading(false);
    }
  };

  return (
    <div className="container">
      <div className="page-header">
        <div>
          <h1 className="page-title">📒 Contactos</h1>
          <p className="page-subtitle">Gestiona tu agenda con Amazon DynamoDB</p>
        </div>
        <Link to="/nuevo" className="btn btn-primary">
          + Nuevo contacto
        </Link>
      </div>

      {/* Búsqueda */}
      <form className="search-bar" onSubmit={handleSearch}>
        <input
          className="search-input"
          placeholder="Buscar por nombre o email..."
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
        />
        <button type="submit" className="btn btn-primary">
          🔍 Buscar
        </button>
        {search && (
          <button
            type="button"
            className="btn btn-ghost"
            onClick={() => { setSearchInput(""); setSearch(""); }}
          >
            ✕ Limpiar
          </button>
        )}
      </form>

      {successMsg && <div className="alert alert-success">{successMsg}</div>}
      {error && <div className="alert alert-error">⚠️ {error}</div>}

      <div className="card">
        {loading ? (
          <div className="loading-center">
            <div className="spinner" />
          </div>
        ) : contactos.length === 0 ? (
          <div className="empty-state">
            <div className="empty-state-icon">🗂️</div>
            <p className="empty-state-text">
              {search ? "No se encontraron contactos con esa búsqueda." : "No hay contactos aún."}
            </p>
            <Link to="/nuevo" className="btn btn-primary">
              + Crear primer contacto
            </Link>
          </div>
        ) : (
          <>
            <div className="table-wrapper">
              <table>
                <thead>
                  <tr>
                    <th>Nombre</th>
                    <th>Email</th>
                    <th>Teléfono</th>
                    <th>Empresa</th>
                    <th>Acciones</th>
                  </tr>
                </thead>
                <tbody>
                  {contactos.map((c) => (
                    <tr key={c.contactoId}>
                      <td>
                        <strong>{c.nombre}</strong>
                      </td>
                      <td style={{ color: "var(--text-muted)" }}>{c.email}</td>
                      <td>{c.telefono || <span style={{ color: "var(--border)" }}>—</span>}</td>
                      <td>
                        {c.empresa ? (
                          <span className="badge badge-primary">{c.empresa}</span>
                        ) : (
                          <span style={{ color: "var(--border)" }}>—</span>
                        )}
                      </td>
                      <td>
                        <div className="td-actions">
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => navigate(`/contacto/${c.contactoId}`)}
                            title="Ver detalle"
                          >
                            👁️
                          </button>
                          <button
                            className="btn btn-ghost btn-sm"
                            onClick={() => navigate(`/editar/${c.contactoId}`)}
                            title="Editar"
                          >
                            ✏️
                          </button>
                          <button
                            className="btn btn-danger btn-sm"
                            onClick={() => confirmDelete(c)}
                            title="Eliminar"
                          >
                            🗑️
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Paginación */}
            <div className="pagination">
              <button
                className="btn btn-ghost btn-sm"
                onClick={handlePrevPage}
                disabled={keys.length === 0}
              >
                ← Anterior
              </button>
              <button
                className="btn btn-ghost btn-sm"
                onClick={handleNextPage}
                disabled={!nextKey}
              >
                Siguiente →
              </button>
            </div>
          </>
        )}
      </div>

      {deleteTarget && (
        <ConfirmModal
          title="Eliminar contacto"
          message={`¿Estás seguro de que deseas eliminar a "${deleteTarget.nombre}"? Esta acción no se puede deshacer.`}
          onConfirm={handleDelete}
          onCancel={() => setDeleteTarget(null)}
          loading={deleteLoading}
        />
      )}
    </div>
  );
}
