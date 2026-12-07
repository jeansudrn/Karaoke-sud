let cacheMusicas = [];
let filaCantores = [];
let letrasAtuais = [];
let musicaSelecionadaParaFila = null;

const audioPlayer = document.getElementById("audio-player");
const visorLetras = document.getElementById("visor-letras");
const listaFilaEl = document.getElementById("lista-fila");
const contadorFilaEl = document.getElementById("contador-fila");

// --- NAVEGAÇÃO ENTRE TELAS ---
const telas = {
    palco: document.getElementById("tela-palco"),
    catalogo: document.getElementById("tela-catalogo"),
    cadastro: document.getElementById("tela-cadastro")
};

function mostrarTela(nomeTela) {
    Object.values(telas).forEach(t => t.classList.add("oculto"));
    telas[nomeTela].classList.remove("oculto");

    document.querySelectorAll(".controles-topo button").forEach(b => b.classList.remove("ativo"));
    if (nomeTela === "palco") document.getElementById("btn-modo-palco").classList.add("ativo");
    if (nomeTela === "catalogo") {
        document.getElementById("btn-modo-celular").classList.add("ativo");
        renderizarCatalogo();
    }
    if (nomeTela === "cadastro") document.getElementById("btn-nova-musica").classList.add("ativo");
}

document.getElementById("btn-modo-palco").onclick = () => mostrarTela("palco");
document.getElementById("btn-modo-celular").onclick = () => mostrarTela("catalogo");
document.getElementById("btn-nova-musica").onclick = () => mostrarTela("cadastro");

// --- PARSER DE LETRAS .LRC ---
function interpretarLRC(textoLrc) {
    const linhas = textoLrc.split("\n");
    const resultado = [];
    const regexTempo = /\[(\d{2}):(\d{2}\.\d{2})\](.*)/;

    linhas.forEach(linha => {
        const match = linha.match(regexTempo);
        if (match) {
            const minutos = parseInt(match[1], 10);
            const segundos = parseFloat(match[2]);
            const tempoTotal = minutos * 60 + segundos;
            const texto = match[3].trim();
            resultado.push({ tempo: tempoTotal, texto });
        }
    });

    return resultado.sort((a, b) => a.tempo - b.tempo);
}

// --- SINCRONIZAÇÃO EM TEMPO REAL ---
audioPlayer.addEventListener("timeupdate", () => {
    const tempoAtual = audioPlayer.currentTime;
    let indiceAtivo = -1;

    for (let i = 0; i < letrasAtuais.length; i++) {
        if (tempoAtual >= letrasAtuais[i].tempo) {
            indiceAtivo = i;
        } else {
            break;
        }
    }

    const elementosLinha = document.querySelectorAll(".linha-letra");
    elementosLinha.forEach((el, index) => {
        if (index === indiceAtivo) {
            if (!el.classList.contains("ativa")) {
                el.classList.add("ativa");
                el.scrollIntoView({ behavior: "smooth", block: "center" });
            }
        } else {
            el.classList.remove("ativa");
        }
    });
});

// --- TOCAR MÚSICA NO TELÃO ---
function carregarNoPalco(itemFila) {
    const musica = itemFila.musicas;
    const cantor = itemFila.cantor_nome;

    document.getElementById("badge-categoria").textContent = musica.categoria;
    document.getElementById("titulo-atual").textContent = `${musica.titulo} - ${musica.artista}`;
    document.getElementById("cantor-atual").textContent = `🎤 Cantando agora: ${cantor}`;

    letrasAtuais = interpretarLRC(musica.letra_lrc);
    visorLetras.innerHTML = letrasAtuais
        .map(l => `<p class="linha-letra">${l.texto}</p>`)
        .join("");

    audioPlayer.src = musica.audio_url;
    audioPlayer.play().catch(() => {
        // Aguarda clique manual no play caso o navegador bloqueie autoplay
    });
}

document.getElementById("btn-proxima").onclick = async () => {
    if (filaCantores.length === 0) {
        alert("A fila está vazia! Peça para os jovens escolherem uma música.");
        return;
    }
    const proximo = filaCantores[0];
    await BancoDeDados.removerOuConcluirFila(proximo.id);
    carregarNoPalco(proximo);
    await sincronizarFila();
};

// --- CATÁLOGO E FILTROS ---
async function carregarMusicasDoBanco() {
    cacheMusicas = await BancoDeDados.obterMusicas();
    renderizarCatalogo();
}

function renderizarCatalogo() {
    const busca = document.getElementById("busca-musica").value.toLowerCase();
    const categoria = document.getElementById("filtro-categoria").value;
    const grid = document.getElementById("grid-musicas");

    const filtradas = cacheMusicas.filter(m => {
        const bateTexto = m.titulo.toLowerCase().includes(busca) || m.artista.toLowerCase().includes(busca);
        const bateCategoria = categoria === "todas" || m.categoria === categoria;
        return bateTexto && bateCategoria;
    });

    if (filtradas.length === 0) {
        grid.innerHTML = `<p style="color: #94a3b8;">Nenhuma música encontrada.</p>`;
        return;
    }

    grid.innerHTML = filtradas.map(m => `
        <div class="card-musica">
            <div>
                <span class="badge">${m.categoria}</span>
                <h3 style="margin-top: 0.6rem;">${m.titulo}</h3>
                <p style="color: #94a3b8; font-size: 0.9rem;">${m.artista}</p>
            </div>
            <button class="btn-primario" onclick="abrirModalFila(${m.id})">🎤 Cantar Esta</button>
        </div>
    `).join("");
}

document.getElementById("busca-musica").oninput = renderizarCatalogo;
document.getElementById("filtro-categoria").onchange = renderizarCatalogo;

// --- MODAL E FILA ---
function abrirModalFila(musicaId) {
    musicaSelecionadaParaFila = cacheMusicas.find(m => m.id === musicaId);
    document.getElementById("modal-musica-nome").textContent = musicaSelecionadaParaFila.titulo;
    document.getElementById("input-nome-cantor").value = "";
    document.getElementById("modal-cantor").classList.remove("oculto");
}

document.getElementById("btn-cancelar-modal").onclick = () => {
    document.getElementById("modal-cantor").classList.add("oculto");
};

document.getElementById("btn-confirmar-fila").onclick = async () => {
    const cantor = document.getElementById("input-nome-cantor").value.trim() || "Jovem Anônimo";
    const entrou = await BancoDeDados.entrarNaFila(musicaSelecionadaParaFila.id, cantor);

    document.getElementById("modal-cantor").classList.add("oculto");
    if (entrou) {
        alert(`"${musicaSelecionadaParaFila.titulo}" adicionada à fila para ${cantor}!`);
        await sincronizarFila();
    }
};

async function sincronizarFila() {
    filaCantores = await BancoDeDados.obterFila();
    contadorFilaEl.textContent = filaCantores.length;
    listaFilaEl.innerHTML = filaCantores.map((item, idx) => `
        <li class="item-fila">
            <div>
                <strong>#${idx + 1} - ${item.cantor_nome}</strong>
                <div style="font-size: 0.85rem; color: #94a3b8;">${item.musicas.titulo}</div>
            </div>
            <button onclick="removerDaFila(${item.id})" title="Remover">✕</button>
        </li>
    `).join("");
}

async function removerDaFila(idFila) {
    await BancoDeDados.removerOuConcluirFila(idFila);
    await sincronizarFila();
}

// --- CADASTRO DE NOVA MÚSICA ---
document.getElementById("form-nova-musica").onsubmit = async (e) => {
    e.preventDefault();
    const nova = {
        titulo: document.getElementById("cad-titulo").value,
        artista: document.getElementById("cad-artista").value,
        categoria: document.getElementById("cad-categoria").value,
        audioUrl: document.getElementById("cad-audio").value,
        letraLrc: document.getElementById("cad-lrc").value
    };

    const sucesso = await BancoDeDados.adicionarMusica(nova);
    if (sucesso) {
        e.target.reset();
        alert("Música salva no banco online com sucesso!");
        await carregarMusicasDoBanco();
        mostrarTela("catalogo");
    }
};

// Inicialização do App
carregarMusicasDoBanco();
sincronizarFila();
BancoDeDados.escutarFilaAoVivo(sincronizarFila);