// Feedback sonoro leve do questionário, gerado via Web Audio API (sem arquivos
// externos — evita licença e mantém o bundle leve). Tons curtos e discretos,
// coerentes com a identidade premium do app. Um som por ação, sem sobreposição.

const STORAGE_KEY = "maneapp:som";

// Criado de forma preguiçosa: instanciar no topo quebraria o SSR (não há
// AudioContext no servidor) e os navegadores bloqueiam áudio antes da 1ª
// interação do usuário.
let ctx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === "undefined") return null;
  if (!ctx) {
    const AC =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  }
  return ctx;
}

export function somLigado(): boolean {
  if (typeof window === "undefined") return true;
  try {
    // Ligado por padrão: só fica mudo se o usuário tiver desativado.
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSomLigado(ligado: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY, ligado ? "on" : "off");
  } catch {
    // ignora
  }
}

function tocarTom(frequencia: number, duracao: number, volume = 0.12) {
  const audio = getCtx();
  if (!audio) return;
  // Navegadores suspendem o contexto até a 1ª interação — retoma no 1º toque.
  if (audio.state === "suspended") void audio.resume();

  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.connect(gain);
  gain.connect(audio.destination);
  osc.type = "sine";
  osc.frequency.value = frequencia;
  gain.gain.setValueAtTime(volume, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + duracao);
  osc.start();
  osc.stop(audio.currentTime + duracao);
}

// Toque curto e agudo: feedback de seleção de resposta.
export function tocarSelecao() {
  if (!somLigado()) return;
  tocarTom(880, 0.08, 0.1);
}

// Dois tons subindo: sensação de progresso ao avançar de etapa.
export function tocarAvanco() {
  if (!somLigado()) return;
  tocarTom(660, 0.12, 0.12);
  setTimeout(() => tocarTom(880, 0.1, 0.1), 60);
}

// Sequência curta e ascendente que finaliza um tom acima (dó–mi–sol–lá):
// conclusão ao enviar a foto, resolvendo para cima.
export function tocarConclusao() {
  if (!somLigado()) return;
  tocarTom(523, 0.12, 0.12);
  setTimeout(() => tocarTom(659, 0.12, 0.12), 80);
  setTimeout(() => tocarTom(784, 0.12, 0.12), 160);
  setTimeout(() => tocarTom(880, 0.24, 0.13), 240);
}
