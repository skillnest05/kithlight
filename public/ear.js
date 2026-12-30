// Hands the sound of the microphone to the page in small pieces. Nothing is kept here.
class Ear extends AudioWorkletProcessor {
  constructor() {
    super();
    this.piece = new Float32Array(2048);
    this.at = 0;
  }
  process([input]) {
    const sound = input[0];
    if (!sound) return true;
    for (const value of sound) {
      this.piece[this.at++] = value;
      if (this.at === this.piece.length) {
        this.port.postMessage(this.piece);
        this.piece = new Float32Array(2048);
        this.at = 0;
      }
    }
    return true;
  }
}
registerProcessor('ear', Ear);
