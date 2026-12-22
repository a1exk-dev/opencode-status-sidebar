import type { SessionMessage } from './host.ts';
import { folderLineOf } from './skill-text.ts';
import { keptCall } from './tool-calls.ts';

// A copy of a message with only the fields that the Plugin reads. The Plugin keeps the full history of a session. The
// results of the tools and the texts of the skills take most of the memory, so the copy does not have them.
export function keptMessage(message: SessionMessage): SessionMessage {
  const { id } = message;
  switch (message.type) {
    case 'assistant': {
      const { type, model, tokens, time, content } = message;
      return {
        id,
        type,
        model,
        tokens,
        time: {
          created: time.created,
          firstToken: time.firstToken,
          streamed: time.streamed,
          completed: time.completed,
        },
        content: content.map((part) =>
          part.type === 'tool' ? keptCall(part) : { type: part.type },
        ),
      };
    }
    case 'user':
      return {
        id,
        type: message.type,
        time: { created: message.time.created },
        skills: message.skills?.map((skill) => ({
          id: skill.id,
          name: skill.name,
          text: folderLineOf(skill.text),
        })),
      };
    case 'skill':
      return {
        id,
        type: message.type,
        time: { created: message.time.created },
        skill: message.skill,
        name: message.name,
        text: folderLineOf(message.text),
      };
    case 'compaction':
      return { id, type: message.type, status: message.status };
    case 'idle':
      return {
        id,
        type: message.type,
        outcome: message.outcome,
        time: { created: message.time.created },
        // The error can also hold the full answer of a provider.
        error: message.error && { message: message.error.message },
      };
    default:
      return { id, type: message.type };
  }
}
