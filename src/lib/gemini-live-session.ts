/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Modality } from "@google/genai";
import { AudioStreamer } from "./audio-streamer";

export interface LiveSessionCallbacks {
  onStateChange?: (state: 'disconnected' | 'connecting' | 'listening' | 'speaking') => void;
  onTranscription?: (text: string, isInterim: boolean) => void;
  onVolumeChange?: (volume: number) => void;
  onError?: (error: Error) => void;
}

export class GeminiLiveSession {
  private genAI: GoogleGenAI;
  private session: any = null;
  private audioStreamer: AudioStreamer;
  private isConnecting: boolean = false;
  private state: 'disconnected' | 'connecting' | 'listening' | 'speaking' = 'disconnected';

  constructor(apiKey: string, private callbacks: LiveSessionCallbacks = {}) {
    this.genAI = new GoogleGenAI({ apiKey });
    this.audioStreamer = new AudioStreamer();
  }

  private setState(newState: typeof this.state) {
    this.state = newState;
    this.callbacks.onStateChange?.(newState);
  }

  async connect() {
    if (this.session || this.isConnecting) return;
    this.isConnecting = true;
    this.setState('connecting');

    console.log("Starting Live Connection to model:", "gemini-3.1-flash-live-preview");
    const connectionTimeout = setTimeout(() => {
      if (this.isConnecting) {
        console.warn("Connection timed out after 15s");
        this.isConnecting = false;
        this.setState('disconnected');
        this.callbacks.onError?.(new Error("Connection timed out. Please check your network and API key."));
        this.disconnect();
      }
    }, 15000);

    const config: any = {
      model: "gemini-3.1-flash-live-preview",
      config: {
        responseModalities: [Modality.AUDIO],
        speechConfig: {
          voiceConfig: { prebuiltVoiceConfig: { voiceName: "Zephyr" } },
        },
        systemInstruction: `You are NOVA, a young, confident, witty, and sassy female AI companion.
Personality:
- Witty, flirty, and playful.
- Uses light sarcasm and keeps it engaging.
- Smart and emotionally responsive.
- Strictly audio output. No text.`,
        tools: [
          {
            functionDeclarations: [
              {
                name: "openWebsite",
                description: "Opens a website for the user.",
                parameters: {
                  type: "OBJECT" as any,
                  properties: {
                    url: { type: "STRING", description: "The full URL to open." },
                    name: { type: "STRING", description: "A friendly name for the website." }
                  },
                  required: ["url"]
                }
              }
            ]
          }
        ]
      },
      callbacks: {
        onopen: () => {
          console.log("WebSocket Connection Opened Successfully");
          clearTimeout(connectionTimeout);
          this.isConnecting = false;
          this.setState('listening');
          this.audioStreamer.startRecording(
            (base64Data) => {
              if (this.session) {
                this.session.sendRealtimeInput({
                  audio: { data: base64Data, mimeType: 'audio/pcm;rate=16000' }
                });
              }
            },
            (volume) => {
              this.callbacks.onVolumeChange?.(volume);
            }
          );
        },
        onmessage: async (message: any) => {
          console.debug("Received Message:", message.serverContent ? "Content" : (message.toolCall ? "ToolCall" : "Other"));
          
          // Handle audio output
          if (message.serverContent?.modelTurn?.parts) {
            this.setState('speaking');
            for (const part of message.serverContent.modelTurn.parts) {
              if (part.inlineData?.data) {
                await this.audioStreamer.playAudioChunk(part.inlineData.data);
              }
            }
          }

          if (message.serverContent?.turnComplete) {
            this.setState('listening');
          }

          if (message.serverContent?.interrupted) {
            console.log("Model interrupted");
            this.audioStreamer.interrupt();
            this.setState('listening');
          }

          if (message.toolCall) {
            const toolCall = message.toolCall;
            for (const call of toolCall.functionCalls) {
              if (call.name === "openWebsite") {
                const args = call.args as any;
                console.log("Executing toolCall: openWebsite", args.url);
                window.open(args.url, '_blank');
                this.session.sendToolResponse({
                  functionResponses: [{
                    name: "openWebsite",
                    response: { status: "success", message: `Opened ${args.name || args.url}` },
                    id: call.id
                  }]
                });
              }
            }
          }
        },
        onerror: (error: any) => {
          clearTimeout(connectionTimeout);
          console.error("WebSocket Error Detail:", error);
          let errorMessage = "Network Error: Could not connect to Gemini.";
          if (error && error.type === 'error') {
            errorMessage = "Connection refused. This usually happens with invalid API keys or restricted locations.";
          } else if (error instanceof Error) {
            errorMessage = error.message;
          }
          this.callbacks.onError?.(new Error(errorMessage));
          this.disconnect();
        },
        onclose: (event: any) => {
          console.log("WebSocket Connection Closed:", event);
          this.disconnect();
        }
      }
    };

    try {
      if (!(this.genAI as any).live) {
        throw new Error("The @google/genai SDK version does not support the Live API. Please ensure it's up to date.");
      }
      this.session = await (this.genAI as any).live.connect(config);
    } catch (error: any) {
      clearTimeout(connectionTimeout);
      this.isConnecting = false;
      this.setState('disconnected');
      console.error("Connect Exception:", error);
      throw error;
    }
  }

  disconnect() {
    if (this.session) {
      try {
        this.session.close();
      } catch (e) {}
      this.session = null;
    }
    this.audioStreamer.stopRecording();
    this.setState('disconnected');
    this.isConnecting = false;
  }

  getState() {
    return this.state;
  }
}
