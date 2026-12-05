import { useState, useEffect } from 'react'

const API_BASE =
  import.meta.env.VITE_API_URL !== undefined
    ? import.meta.env.VITE_API_URL
    : 'http://localhost:5000'

export default function App() {
  const [mensagens, setMensagens] = useState([])
  const [autor, setAutor] = useState('')
  const [texto, setTexto] = useState('')
  const [erro, setErro] = useState('')
  const [carregando, setCarregando] = useState(false)

  const carregarMensagens = async () => {
    try {
      const res = await fetch(`${API_BASE}/api/mensagens`)
      if (!res.ok) throw new Error('Falha ao buscar mensagens')
      const data = await res.json()
      setMensagens(data)
      setErro('')
    } catch (err) {
      setErro('Erro ao conectar com a API: ' + err.message)
    }
  }

  useEffect(() => {
    carregarMensagens()
  }, [])

  const enviarMensagem = async (e) => {
    e.preventDefault()
    if (!autor.trim() || !texto.trim()) return
    setCarregando(true)
    try {
      const res = await fetch(`${API_BASE}/api/mensagens`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ autor, texto }),
      })
      if (!res.ok) throw new Error('Falha ao enviar mensagem')
      setAutor('')
      setTexto('')
      await carregarMensagens()
    } catch (err) {
      setErro('Erro ao salvar mensagem: ' + err.message)
    } finally {
      setCarregando(false)
    }
  }

  return (
    <div style={{ maxWidth: 640, margin: '40px auto', fontFamily: 'sans-serif', padding: '0 16px' }}>
      <h1>Mural de Mensagens (K8s + Flask + PostgreSQL)</h1>

      <form onSubmit={enviarMensagem} style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 24 }}>
        <input
          type="text"
          placeholder="Seu nome"
          value={autor}
          onChange={(e) => setAutor(e.target.value)}
          required
          style={{ padding: 10, fontSize: 16 }}
        />
        <textarea
          placeholder="Escreva uma mensagem..."
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          required
          rows={3}
          style={{ padding: 10, fontSize: 16 }}
        />
        <button type="submit" disabled={carregando} style={{ padding: 12, fontSize: 16, cursor: 'pointer' }}>
          {carregando ? 'Enviando...' : 'Publicar Mensagem'}
        </button>
      </form>

      {erro && <p style={{ color: 'red' }}>{erro}</p>}

      <h2>Mensagens Salvas ({mensagens.length})</h2>
      {mensagens.length === 0 ? (
        <p style={{ color: '#666' }}>Nenhuma mensagem cadastrada ainda.</p>
      ) : (
        <ul style={{ listStyle: 'none', padding: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
          {mensagens.map((m) => (
            <li key={m.id} style={{ border: '1px solid #ddd', borderRadius: 6, padding: 12 }}>
              <strong>{m.autor}</strong>
              <p style={{ margin: '6px 0' }}>{m.texto}</p>
              <small style={{ color: '#888' }}>{new Date(m.criado_em).toLocaleString('pt-BR')}</small>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
