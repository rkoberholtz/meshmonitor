/**
 * @vitest-environment jsdom
 *
 * A MeshCore hashtag channel's name starts with "#" ("#athens"). Overview ›
 * Messages draws its own "#" before a channel name, so it shows the name
 * without its own: "#athens", never "##athens".
 */
import type { ReactNode } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/react';
import { feedRow, renderMessages } from './renderMessages';
import { unifiedChannels, unifiedMessagesReply } from '../../__fixtures__/messages';
import { SOURCE_IDS } from '../../__fixtures__/athens';

vi.mock('../../../contexts/WebSocketContext', async (orig) => ({
  ...(await orig<object>()),
  WebSocketProvider: ({ children }: { children: ReactNode }) => <>{children}</>,
}));

const MC_TEXT = 'Heading to the beach, back on the hour';
const rename = (name: string) => (name === 'Public' ? '#athens' : name);
const fixtures = {
  'GET /api/unified/channels': () =>
    unifiedChannels.map((c) => (c.sources.some((s) => s.sourceId === SOURCE_IDS.heltec) ? { ...c, name: rename(c.name) } : c)),
  'GET /api/unified/messages': (url: URL) => unifiedMessagesReply(url).map((m) => ({ ...m, channelName: rename(m.channelName) })),
};

describe('a MeshCore hashtag channel on Overview › Messages', () => {
  it('tags a message with one "#"', async () => {
    renderMessages('/overview/messages', { channel: '__all__', fixtures });
    const row = await feedRow(MC_TEXT);
    expect(row).toHaveTextContent('#athens');
    expect(row).not.toHaveTextContent('##');
  });

  it('lists the channel with one "#"', async () => {
    renderMessages('/overview/messages', { channel: '__all__', fixtures });
    await feedRow(MC_TEXT);
    expect(document.body.textContent).toContain('#athens');
    expect(document.body.textContent).not.toContain('##athens');
    expect(screen.queryAllByText(/##/)).toHaveLength(0);
  });
});
