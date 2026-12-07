// =========================================================================
// COLE SUAS CHAVES DO SUPABASE NAS DUAS LINHAS ABAIXO:
// =========================================================================
const SUPABASE_URL = "https://iqhlhlrhvumjfstfzqzb.supabase.co/rest/v1/";
const SUPABASE_KEY = "sb_publishable_1tYXtDTCVLINk1lvTvBosg_yyBm1voO";

const supabaseClient = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY);

const BancoDeDados = {
    // 1. Buscar todas as músicas cadastradas no Supabase
    async obterMusicas() {
        const { data, error } = await supabaseClient
            .from("musicas")
            .select("*")
            .order("titulo", { ascending: true });

        if (error) {
            console.error("Erro ao buscar músicas:", error);
            return [];
        }
        return data;
    },

    // 2. Cadastrar nova música no banco online
    async adicionarMusica(novaMusica) {
        const { error } = await supabaseClient
            .from("musicas")
            .insert([{
                titulo: novaMusica.titulo,
                artista: novaMusica.artista,
                categoria: novaMusica.categoria,
                audio_url: novaMusica.audioUrl,
                letra_lrc: novaMusica.letraLrc
            }]);

        if (error) {
            alert("Erro ao salvar música: " + error.message);
            return false;
        }
        return true;
    },

    // 3. Buscar a fila atual de cantores
    async obterFila() {
        const { data, error } = await supabaseClient
            .from("fila")
            .select("id, cantor_nome, status, criado_em, musicas(*)")
            .eq("status", "aguardando")
            .order("criado_em", { ascending: true });

        if (error) {
            console.error("Erro ao buscar fila:", error);
            return [];
        }
        return data;
    },

    // 4. Adicionar cantor na fila
    async entrarNaFila(musicaId, cantorNome) {
        const { error } = await supabaseClient
            .from("fila")
            .insert([{
                musica_id: musicaId,
                cantor_nome: cantorNome,
                status: "aguardando"
            }]);

        if (error) {
            alert("Erro ao entrar na fila: " + error.message);
            return false;
        }
        return true;
    },

    // 5. Remover ou finalizar item da fila
    async removerOuConcluirFila(idFila) {
        await supabaseClient
            .from("fila")
            .delete()
            .eq("id", idFila);
    },

    // 6. Atualização em Tempo Real (Realtime)
    escutarFilaAoVivo(callbackAtualizacao) {
        supabaseClient
            .channel("fila-ao-vivo")
            .on("postgres_changes", { event: "*", schema: "public", table: "fila" }, () => {
                callbackAtualizacao();
            })
            .subscribe();
    }
};