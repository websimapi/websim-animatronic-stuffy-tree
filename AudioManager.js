export class AudioManager {
    constructor() {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.analyser = this.ctx.createAnalyser();
        this.analyser.fftSize = 256;
        this.dataArray = new Uint8Array(this.analyser.frequencyBinCount);
        this.source = null;
        this.gainNode = this.ctx.createGain();
        this.gainNode.connect(this.ctx.destination);
    }

    async loadBuffer(url) {
        const response = await fetch(url);
        const arrayBuffer = await response.arrayBuffer();
        return await this.ctx.decodeAudioData(arrayBuffer);
    }

    play(buffer) {
        if (this.ctx.state === 'suspended') {
            this.ctx.resume();
        }
        if (this.source) {
            this.source.stop();
        }
        this.source = this.ctx.createBufferSource();
        this.source.buffer = buffer;
        this.source.connect(this.analyser);
        this.analyser.connect(this.gainNode);
        this.source.start(0);
        
        // Return a promise that resolves when audio ends
        return new Promise(resolve => {
            this.source.onended = resolve;
        });
    }

    getVolume() {
        this.analyser.getByteFrequencyData(this.dataArray);
        let sum = 0;
        // Focus on speech frequencies (lower half of fft)
        for (let i = 0; i < this.dataArray.length / 2; i++) {
            sum += this.dataArray[i];
        }
        return sum / (this.dataArray.length / 2);
    }
}

