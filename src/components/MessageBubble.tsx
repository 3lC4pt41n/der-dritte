// ============================================================
// DER DRITTE – Message Bubble Component
// ============================================================

import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import type { Message } from '../types';

interface Props {
  message: Message;
  isOwnMessage: boolean;
}

export default function MessageBubble({ message, isOwnMessage }: Props) {
  const isMediator = message.sender_type === 'mediator';

  return (
    <View
      style={[
        styles.container,
        isMediator
          ? styles.mediatorContainer
          : isOwnMessage
          ? styles.ownContainer
          : styles.otherContainer,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isMediator
            ? styles.mediatorBubble
            : isOwnMessage
            ? styles.ownBubble
            : styles.otherBubble,
        ]}
      >
        {isMediator && (
          <Text style={styles.mediatorLabel}>Der Dritte</Text>
        )}
        <Text
          style={[
            styles.text,
            isMediator
              ? styles.mediatorText
              : isOwnMessage
              ? styles.ownText
              : styles.otherText,
          ]}
        >
          {message.content}
        </Text>
      </View>
      <Text
        style={[
          styles.time,
          isMediator
            ? styles.mediatorTime
            : isOwnMessage
            ? styles.ownTime
            : styles.otherTime,
        ]}
      >
        {formatTime(message.created_at)}
      </Text>
    </View>
  );
}

function formatTime(isoString: string): string {
  const date = new Date(isoString);
  return date.toLocaleTimeString('de-DE', {
    hour: '2-digit',
    minute: '2-digit',
  });
}

const styles = StyleSheet.create({
  container: {
    marginVertical: 4,
    paddingHorizontal: 16,
  },
  ownContainer: {
    alignItems: 'flex-end',
  },
  otherContainer: {
    alignItems: 'flex-start',
  },
  mediatorContainer: {
    alignItems: 'center',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  ownBubble: {
    backgroundColor: '#6B8F71',
    borderBottomRightRadius: 4,
  },
  otherBubble: {
    backgroundColor: '#E8E5E0',
    borderBottomLeftRadius: 4,
  },
  mediatorBubble: {
    backgroundColor: '#F0EDE8',
    borderRadius: 12,
    maxWidth: '90%',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  text: {
    fontSize: 15,
    lineHeight: 21,
  },
  ownText: {
    color: '#FFFFFF',
  },
  otherText: {
    color: '#2D2D2D',
  },
  mediatorText: {
    color: '#4A4A4A',
    fontStyle: 'italic',
    fontSize: 14,
    lineHeight: 20,
  },
  mediatorLabel: {
    fontSize: 11,
    fontWeight: '600',
    color: '#6B8F71',
    marginBottom: 4,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  time: {
    fontSize: 11,
    marginTop: 2,
    color: '#9B9B9B',
  },
  ownTime: {
    textAlign: 'right',
  },
  otherTime: {
    textAlign: 'left',
  },
  mediatorTime: {
    textAlign: 'center',
  },
});
