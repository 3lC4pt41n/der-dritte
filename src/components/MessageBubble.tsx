import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { useTranslation } from 'react-i18next';
import { getDateLocale } from '../i18n';

interface MessageBubbleProps {
  content: string;
  senderName: string;
  senderRole: 'user' | 'mediator' | 'other_participant';
  isOwnMessage: boolean;
  timestamp: string;
}

const MessageBubble: React.FC<MessageBubbleProps> = ({
  content,
  senderName,
  senderRole,
  isOwnMessage,
  timestamp,
}) => {
  const { t } = useTranslation();
  const isMediator = senderRole === 'mediator';

  const formatTime = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleTimeString(getDateLocale(), {
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const displayName = isMediator ? t('common.derDritte') : senderName;

  return (
    <View
      style={[
        styles.container,
        isOwnMessage && styles.ownContainer,
        isMediator && styles.mediatorContainer,
      ]}
    >
      <View
        style={[
          styles.bubble,
          isOwnMessage && styles.ownBubble,
          isMediator && styles.mediatorBubble,
        ]}
      >
        {!isOwnMessage && (
          <Text style={[styles.senderName, isMediator && styles.mediatorName]}>
            {displayName}
          </Text>
        )}
        <Text style={[styles.messageText, isOwnMessage && styles.ownMessageText]}>
          {content}
        </Text>
        <Text style={[styles.timestamp, isOwnMessage && styles.ownTimestamp]}>
          {formatTime(timestamp)}
        </Text>
      </View>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginVertical: 4,
    justifyContent: 'flex-start',
  },
  ownContainer: {
    justifyContent: 'flex-end',
  },
  mediatorContainer: {
    justifyContent: 'center',
  },
  bubble: {
    maxWidth: '80%',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    backgroundColor: '#E8E5E0',
  },
  ownBubble: {
    backgroundColor: '#6B8F71',
  },
  mediatorBubble: {
    backgroundColor: '#F0EDE8',
  },
  senderName: {
    fontSize: 12,
    fontWeight: '600',
    color: '#666',
    marginBottom: 2,
  },
  mediatorName: {
    fontStyle: 'italic',
    color: '#999',
  },
  messageText: {
    fontSize: 16,
    color: '#2D2D2D',
    lineHeight: 20,
  },
  ownMessageText: {
    color: '#fff',
  },
  timestamp: {
    fontSize: 10,
    color: '#999',
    marginTop: 4,
    alignSelf: 'flex-end',
  },
  ownTimestamp: {
    color: 'rgba(255,255,255,0.7)',
  },
});

export default MessageBubble;
