const assert = require('node:assert/strict');
const test = require('node:test');

const { executeSendMessageFlow } = require('../../node_modules/.cache/unit-tests/hooks/chatRoom/sendMessageFlow.js');

function createHarness(overrides = {}) {
  const calls = {
    canSendMessage: 0,
    resolveUserId: 0,
    persistUserMessage: 0,
    getAccessToken: 0,
    mediate: 0,
    parseSuggestedRewrites: 0,
    setSending: [],
    callOrder: [],
  };

  const state = {
    messages: [],
    messageText: '  hello world  ',
    mediatorTyping: false,
    currentUserId: null,
    ...overrides.initialState,
  };

  const context = {
    readOnlyReason: null,
    messageText: state.messageText,
    scope: 'shared',
    roomId: 'room-1',
    threadId: 'thread-1',
    currentUserId: state.currentUserId,
    language: 'de',
    ...overrides.context,
  };

  let lastMediateRequest = null;

  const dependencies = {
    now: () => 1700000000000,
    nowIso: () => '2026-03-12T12:00:00.000Z',
    canSendMessage: async () => {
      calls.canSendMessage += 1;
      calls.callOrder.push('canSendMessage');
      return { allowed: true };
    },
    resolveUserId: async () => {
      calls.resolveUserId += 1;
      calls.callOrder.push('resolveUserId');
      return 'user-1';
    },
    persistUserMessage: async (threadId, content, senderUserId) => {
      calls.persistUserMessage += 1;
      calls.callOrder.push('persistUserMessage');
      return {
        id: 'msg-1',
        thread_id: threadId,
        sender_type: 'user',
        sender_user_id: senderUserId,
        content,
        metadata: {},
        created_at: '2026-03-12T12:00:01.000Z',
      };
    },
    getAccessToken: async () => {
      calls.getAccessToken += 1;
      calls.callOrder.push('getAccessToken');
      return 'token-1';
    },
    mediate: async (request) => {
      calls.mediate += 1;
      calls.callOrder.push('mediate');
      lastMediateRequest = request;
      return { suggested_rewrites: ['Rewrite 1', 'Rewrite 2', 'Rewrite 3'] };
    },
    parseSuggestedRewrites: (payload) => {
      calls.parseSuggestedRewrites += 1;
      if (!payload || typeof payload !== 'object') {
        return [];
      }
      const rewrites = payload.suggested_rewrites;
      if (!Array.isArray(rewrites)) {
        return [];
      }
      return rewrites.slice(0, 2);
    },
    ...overrides.dependencies,
  };

  const mutations = {
    setSending: (value) => {
      calls.setSending.push(value);
    },
    setMediatorTyping: (value) => {
      state.mediatorTyping = value;
    },
    setMessageText: (value) => {
      state.messageText = value;
    },
    setCurrentUserId: (value) => {
      state.currentUserId = state.currentUserId || value;
    },
    appendMessage: (message) => {
      state.messages = [...state.messages, message];
    },
    replaceOptimisticMessage: (optimisticMessageId, savedMessage) => {
      const withoutOptimistic = state.messages.filter((msg) => msg.id !== optimisticMessageId);
      if (withoutOptimistic.some((msg) => msg.id === savedMessage.id)) {
        state.messages = withoutOptimistic;
        return;
      }
      state.messages = [...withoutOptimistic, savedMessage];
    },
    removeMessage: (messageId) => {
      state.messages = state.messages.filter((msg) => msg.id !== messageId);
    },
    ...overrides.mutations,
  };

  return {
    context,
    dependencies,
    mutations,
    state,
    calls,
    getLastMediateRequest: () => lastMediateRequest,
  };
}

test('returns read_only when room is not writable', async () => {
  const harness = createHarness({
    context: { readOnlyReason: 'paused' },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'read_only', reason: 'paused' });
  assert.equal(harness.calls.canSendMessage, 0);
  assert.deepEqual(harness.calls.setSending, []);
});

test('returns empty for whitespace-only message', async () => {
  const harness = createHarness({
    context: { messageText: '   ' },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'empty' });
  assert.equal(harness.calls.canSendMessage, 0);
  assert.deepEqual(harness.calls.setSending, []);
});

test('returns no_tokens when sending is not allowed', async () => {
  const harness = createHarness({
    dependencies: {
      canSendMessage: async () => {
        harness.calls.canSendMessage += 1;
        return { allowed: false };
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'no_tokens' });
  assert.deepEqual(harness.calls.setSending, [true, false]);
  assert.equal(harness.calls.persistUserMessage, 0);
  assert.equal(harness.state.messageText, '  hello world  ');
});

test('returns sent with shared rewrites and updates optimistic message', async () => {
  const harness = createHarness();

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'sent', suggestedRewrites: ['Rewrite 1', 'Rewrite 2'] });
  assert.deepEqual(harness.calls.setSending, [true, false]);
  assert.equal(harness.state.messageText, '');
  assert.equal(harness.state.currentUserId, 'user-1');
  assert.equal(harness.state.messages.length, 1);
  assert.equal(harness.state.messages[0].id, 'msg-1');
  assert.equal(harness.state.mediatorTyping, true);
  assert.equal(harness.calls.parseSuggestedRewrites, 1);
  assert.deepEqual(harness.calls.callOrder.slice(0, 5), [
    'canSendMessage',
    'resolveUserId',
    'getAccessToken',
    'persistUserMessage',
    'mediate',
  ]);
  assert.deepEqual(harness.getLastMediateRequest(), {
    roomId: 'room-1',
    threadId: 'thread-1',
    message: 'hello world',
    scope: 'shared',
    language: 'de',
    accessToken: 'token-1',
  });
});

test('returns sent without rewrites in private scope', async () => {
  const harness = createHarness({
    context: { scope: 'private' },
    dependencies: {
      parseSuggestedRewrites: () => {
        throw new Error('parseSuggestedRewrites must not be called for private scope');
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'sent', suggestedRewrites: [] });
});

test('restores message text and removes optimistic message when persistence fails', async () => {
  const harness = createHarness({
    dependencies: {
      persistUserMessage: async () => {
        harness.calls.persistUserMessage += 1;
        throw new Error('db down');
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.equal(result.status, 'error');
  assert.deepEqual(harness.calls.setSending, [true, false]);
  assert.equal(harness.state.messageText, 'hello world');
  assert.equal(harness.state.messages.length, 0);
  assert.equal(harness.state.mediatorTyping, false);
});

test('fails before persisting when access token is missing', async () => {
  const harness = createHarness({
    dependencies: {
      getAccessToken: async () => {
        harness.calls.getAccessToken += 1;
        harness.calls.callOrder.push('getAccessToken');
        throw new Error('Not authenticated');
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.equal(result.status, 'error');
  assert.equal(harness.calls.persistUserMessage, 0);
  assert.equal(harness.calls.mediate, 0);
  assert.equal(harness.state.messageText, 'hello world');
  assert.deepEqual(harness.calls.callOrder.slice(0, 3), ['canSendMessage', 'resolveUserId', 'getAccessToken']);
});

test('uses existing currentUserId without calling resolveUserId', async () => {
  const harness = createHarness({
    initialState: { currentUserId: 'user-existing' },
    context: { currentUserId: 'user-existing' },
    dependencies: {
      resolveUserId: async () => {
        harness.calls.resolveUserId += 1;
        throw new Error('resolveUserId should not be called');
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.equal(result.status, 'sent');
  assert.equal(harness.calls.resolveUserId, 0);
  assert.equal(harness.state.currentUserId, 'user-existing');
});

test('maps a post-persist no-credit mediation error to no_tokens', async () => {
  const harness = createHarness({
    dependencies: {
      mediate: async () => {
        const error = new Error('No message credits left');
        error.name = 'MediationNoCreditsError';
        error.code = 'no_tokens';
        throw error;
      },
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'no_tokens' });
  assert.equal(harness.state.messageText, '');
  assert.equal(harness.state.messages.length, 1);
  assert.equal(harness.state.messages[0].id, 'msg-1');
  assert.equal(harness.state.mediatorTyping, false);
});

test('surfaces contract_pending as a local control message', async () => {
  const harness = createHarness({
    dependencies: {
      mediate: async () => ({
        contract_pending: true,
        mediator_message: 'Bitte erst den Vertrag bestaetigen.',
      }),
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'contract_pending', mediatorMessage: 'Bitte erst den Vertrag bestaetigen.' });
  assert.equal(harness.state.messages.length, 2);
  assert.equal(harness.state.messages[1].sender_type, 'mediator');
  assert.deepEqual(harness.state.messages[1].metadata, { phase: 'contract_pending', local: true });
  assert.equal(harness.state.mediatorTyping, false);
});

test('surfaces turn_in_progress as a local control message without failing the send', async () => {
  const harness = createHarness({
    dependencies: {
      mediate: async () => ({
        status: 'turn_in_progress',
        mediator_message: 'Der Mediator antwortet gerade.',
      }),
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'sent', suggestedRewrites: [] });
  assert.equal(harness.state.messages.length, 2);
  assert.equal(harness.state.messages[1].sender_type, 'mediator');
  assert.deepEqual(harness.state.messages[1].metadata, { phase: 'turn_in_progress', local: true });
  assert.equal(harness.state.mediatorTyping, false);
});

test('does not inject a local barrier_active ack because the server persists it', async () => {
  const harness = createHarness({
    dependencies: {
      mediate: async () => ({
        barrier_active: true,
        mediator_message: 'Danke, ich warte auf die andere Seite.',
      }),
    },
  });

  const result = await executeSendMessageFlow({
    context: harness.context,
    dependencies: harness.dependencies,
    mutations: harness.mutations,
  });

  assert.deepEqual(result, { status: 'sent', suggestedRewrites: [] });
  assert.equal(harness.state.messages.length, 1);
  assert.equal(harness.state.messages[0].id, 'msg-1');
  assert.equal(harness.state.mediatorTyping, false);
});
