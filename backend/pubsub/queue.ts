import EventEmitter from 'events';

export interface PubSubMessage<T = any> {
  messageId: string;
  topic: string;
  data: T;
  attributes: Record<string, string>;
  publishTime: string;
  deliveryAttempt: number;
}

export type MessageHandler<T = any> = (message: PubSubMessage<T>) => Promise<void>;

class PubSubBroker extends EventEmitter {
  private topics: Set<string> = new Set([
    'flowpilot.missions.quick',
    'flowpilot.missions.start',
    'flowpilot.tasks.dispatch',
    'flowpilot.tasks.recovery',
    'flowpilot.events.stream',
  ]);
  private subscriptions: Map<string, MessageHandler[]> = new Map();
  private queue: PubSubMessage[] = [];
  private isProcessing = false;

  constructor() {
    super();
  }

  public subscribe<T = any>(topic: string, handler: MessageHandler<T>): void {
    if (!this.topics.has(topic)) {
      this.topics.add(topic);
    }
    const handlers = this.subscriptions.get(topic) || [];
    handlers.push(handler as MessageHandler);
    this.subscriptions.set(topic, handlers);
  }

  public async publish<T = any>(
    topic: string,
    data: T,
    attributes: Record<string, string> = {}
  ): Promise<string> {
    const messageId = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
    const msg: PubSubMessage<T> = {
      messageId,
      topic,
      data,
      attributes,
      publishTime: new Date().toISOString(),
      deliveryAttempt: 1,
    };

    this.queue.push(msg);
    this.emit('message_enqueued', msg);
    this.processQueue();
    return messageId;
  }

  private async processQueue(): Promise<void> {
    if (this.isProcessing || this.queue.length === 0) return;
    this.isProcessing = true;

    while (this.queue.length > 0) {
      const msg = this.queue.shift();
      if (!msg) break;

      const handlers = this.subscriptions.get(msg.topic) || [];
      for (const handler of handlers) {
        try {
          await handler(msg);
        } catch (err) {
          console.error(`[PubSub] Error processing message on topic ${msg.topic}:`, err);
          if (msg.deliveryAttempt < 3) {
            msg.deliveryAttempt++;
            this.queue.push(msg); // Nack / retry backoff
          }
        }
      }
    }

    this.isProcessing = false;
  }

  public getQueueDepth(): number {
    return this.queue.length;
  }

  public getTopics(): string[] {
    return Array.from(this.topics);
  }
}

export const pubsubBroker = new PubSubBroker();
