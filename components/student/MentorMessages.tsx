import { readApiJson } from "@/lib/api-response";
import React, { useEffect, useRef, useState } from 'react';
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ShimmerSkeleton } from "@/components/ui/dashboard-loading-skeleton";
import { Send, User, RefreshCw, Wifi, WifiOff, Bell, BellOff, Check, CheckCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { useRealtimeMessages, Message } from "../../hooks/use-realtime-messages";
import { useMessageNotifications, useReadReceipts } from "../../hooks/use-message-notifications";

interface Mentor {
  id: number;
  name: string;
  email: string;
  program: string;
}

interface MentorMessagesProps {
  studentId: number;
  studentEmail: string;
  studentName: string;
  onUnreadCountChange?: (count: number) => void;
}

export default function MentorMessages({ studentId, studentEmail, studentName, onUnreadCountChange }: MentorMessagesProps) {
  const [mentors, setMentors] = useState<Mentor[]>([]);
  const [selectedMentor, setSelectedMentor] = useState<Mentor | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const sendInFlightRef = useRef(false);
  const [error, setError] = useState<string | null>(null);
  const scrollAreaRef = React.useRef<HTMLDivElement>(null);

  // Notifications setup
  const {
    permission,
    requestPermission,
    unreadCount,
    markAsRead,
    handleNewMessage: notifyNewMessage,
  } = useMessageNotifications({
    userId: studentId,
    userName: studentName,
    onNewMessage: (message) => {
      // Additional handling when new message arrives
      console.log('New message notification:', message);
    },
  });

  // Bubble unread count to parent for sidebar badge
  useEffect(() => {
    onUnreadCountChange?.(unreadCount);
  }, [unreadCount, onUnreadCountChange]);

  // Real-time message subscription
  const { isConnected, error: realtimeError } = useRealtimeMessages({
    studentId,
    teacherId: selectedMentor?.id || 0,
    onNewMessage: (message) => {
      // Add new message to the list if it's not already there
      setMessages((prev) => {
        const exists = prev.some((m) => m.id === message.id);
        if (exists) return prev;
        const newMessages = [...prev, message];
        
        // Trigger notification
        notifyNewMessage(message);
        
        return newMessages;
      });
    },
  });

  // Mark messages as read when viewing conversation
  const unreadMessageIds = messages
    .filter((m) => !m.isRead && m.recipientId === studentId)
    .map((m) => m.id);

  useReadReceipts({
    messageIds: unreadMessageIds,
    isVisible: selectedMentor !== null,
  });

  // Fetch student's mentors
  useEffect(() => {
    const fetchMentors = async () => {
      try {
        setIsLoading(true);
        setError(null);
        const response = await fetch(`/api/student/mentors?studentEmail=${encodeURIComponent(studentEmail)}`);

        if (!response.ok) {
          const fallbackMessage = `Failed to fetch mentors (${response.status})`;
          setMentors([]);
          setSelectedMentor(null);
          setError(fallbackMessage);
          return;
        }

        const data = await readApiJson(response);
        if (data.success && Array.isArray(data.mentors)) {
          setMentors(data.mentors);
          return;
        }

        setMentors([]);
        setSelectedMentor(null);
        setError(data.error || 'No mentors available right now');
      } catch (err) {
        setMentors([]);
        setSelectedMentor(null);
        setError(err instanceof Error ? err.message : 'Failed to load mentors');
        console.error("Error fetching mentors:", err);
      } finally {
        setIsLoading(false);
      }
    };

    if (studentEmail) {
      fetchMentors();
    }
  }, [studentEmail]);

  useEffect(() => {
    setSelectedMentor((current) => {
      if (!mentors.length) return null;
      if (current && mentors.some((mentor) => mentor.id === current.id)) return current;
      return mentors[0];
    });
  }, [mentors]);

  // Fetch messages when a mentor is selected (one-time fetch, real-time updates via Pusher)
  useEffect(() => {
    const fetchMessages = async () => {
      if (!selectedMentor) return;
      
      try {
        setIsLoading(true);
        
        const endpoint = `/api/messages/student?studentId=${studentId}&teacherId=${selectedMentor.id}`;
        console.log('Fetching messages from:', endpoint);
        
        const response = await fetch(endpoint);
        const data = await readApiJson(response);
        
        if (response.ok && data.success) {
          console.log('Successfully fetched messages:', data.messages?.length || 0);
          setMessages(data.messages || []);
          setError(null);
        } else {
          console.error('Failed to fetch messages:', data.error);
          setMessages([]);
          setError(data.error || "Failed to load messages");
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Failed to load messages');
        console.error("Error fetching messages:", err);
        setMessages([]);
      } finally {
        setIsLoading(false);
      }
    };

    if (selectedMentor) {
      fetchMessages();
      // No more polling! Real-time updates via Pusher
    }
  }, [selectedMentor, studentId]);

  // Send a message
  const sendMessage = async () => {
    if (sendInFlightRef.current || isSending) return;
    if (!newMessage.trim() || !selectedMentor) return;
    
    sendInFlightRef.current = true;
    setIsSending(true);
    setError(null);
    
    // Create optimistic message BEFORE sending
    const optimisticId = `temp-${Date.now()}-${Math.random()}`;
    const optimisticMsg: Message = {
      id: optimisticId,
      senderId: studentId,
      recipientId: selectedMentor.id,
      content: newMessage.trim(),
      timestamp: new Date().toISOString(),
      senderName: studentName,
      senderRole: 'student'
    };
    
    // Add message to UI immediately (optimistic update)
    setMessages(prevMessages => [...prevMessages, optimisticMsg]);
    
    // Clear input immediately
    const messageContent = newMessage.trim();
    setNewMessage('');
    
    try {
      console.log('Sending message to:', selectedMentor.name);
      const response = await fetch('/api/messages/send', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          senderId: studentId,
          senderRole: 'student',
          recipientId: selectedMentor.id,
          recipientRole: 'teacher',
          content: messageContent,
        }),
      });
      
      const data = await readApiJson(response);
      
      if (response.ok && data.success) {
        console.log('Message sent successfully');
        
        // Replace optimistic message with real one from server
        setMessages(prevMessages => 
          prevMessages.map(m => 
            m.id === optimisticId 
              ? { ...m, id: data.messageId }
              : m
          )
        );
      } else {
        // Remove optimistic message on failure
        setMessages(prevMessages => 
          prevMessages.filter(m => m.id !== optimisticId)
        );
        throw new Error(data.error || 'Failed to send message');
      }
    } catch (err) {
      console.error("Error sending message:", err);
      // Remove the optimistic message on error
      setMessages(prevMessages => 
        prevMessages.filter(m => m.id !== optimisticId)
      );
      setError(err instanceof Error ? err.message : 'Failed to send message');
      // Restore the message in input
      setNewMessage(messageContent);
      
      setTimeout(() => {
        setError(null);
      }, 5000);
    } finally {
      setIsSending(false);
      sendInFlightRef.current = false;
    }
  };

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 w-full">
      {/* Mentors List */}
      <Card className="lg:col-span-1">
        <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-3">
          <CardTitle className="text-base sm:text-lg">My Mentors</CardTitle>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          {isLoading && mentors.length === 0 ? (
            <div className="space-y-3 p-2">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={`mentor-loading-${index}`} className="flex items-center gap-3 p-2">
                  <ShimmerSkeleton className="h-8 w-8 rounded-full" />
                  <div className="flex-1 space-y-2">
                    <ShimmerSkeleton className="h-4 w-2/3" />
                    <ShimmerSkeleton className="h-3 w-1/3" />
                  </div>
                </div>
              ))}
            </div>
          ) : mentors.length === 0 ? (
            <div className="text-center p-6 sm:p-8 text-gray-500">
              <User className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-2 text-gray-400" />
              <p className="text-xs sm:text-sm">No mentors assigned yet</p>
            </div>
          ) : (
            <div className="space-y-2 max-h-60 lg:max-h-[480px] overflow-y-auto">
              {mentors.map((mentor) => (
                <div 
                  key={mentor.id} 
                  className={cn(
                    "p-2.5 sm:p-3 rounded-lg cursor-pointer hover:bg-gray-50 transition-colors",
                    selectedMentor?.id === mentor.id && "bg-blue-50 border border-blue-200"
                  )}
                  onClick={() => setSelectedMentor(mentor)}
                >
                  <div className="flex items-start gap-3">
                    <Avatar className="h-8 w-8 shrink-0">
                      <AvatarFallback className="text-xs bg-blue-100 text-blue-600">
                        {mentor.name.split(' ').map(n => n[0]).join('')}
                      </AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                      <p className="text-xs sm:text-sm font-medium truncate">{mentor.name}</p>
                      <p className="text-xs text-gray-600 truncate">{mentor.program}</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Message Area */}
      <Card className="lg:col-span-2">
        <CardHeader className="p-4 sm:p-6 pb-2 sm:pb-3">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
            <CardTitle className="text-base sm:text-lg truncate max-w-full">
              {selectedMentor 
                ? `Chat with ${selectedMentor.name}` 
                : "Select a mentor to start chatting"}
            </CardTitle>
            {selectedMentor && (
              <div className="flex items-center gap-2 self-end sm:self-auto">
                {/* Notification Bell */}
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={requestPermission}
                  title={permission === 'granted' ? 'Notifications enabled' : 'Enable notifications'}
                  className="h-8 px-2 text-xs"
                >
                  {permission === 'granted' ? (
                    <Bell className="h-4 w-4 text-green-600" />
                  ) : (
                    <BellOff className="h-4 w-4 text-gray-400" />
                  )}
                  {unreadCount > 0 && (
                    <span className="ml-1 text-[10px] bg-red-500 text-white rounded-full px-1.5 py-0.5">
                      {unreadCount}
                    </span>
                  )}
                </Button>
                
                {/* Connection Status */}
                {isConnected ? (
                  <div className="flex items-center gap-1 text-green-600 text-xs">
                    <Wifi className="h-3 w-3" />
                    <span>Connected</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-gray-400 text-xs">
                    <WifiOff className="h-3 w-3" />
                    <span>Connecting...</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </CardHeader>
        <CardContent className="p-4 sm:p-6 pt-0">
          {!selectedMentor ? (
            <div className="flex items-center justify-center h-64 sm:h-96 text-gray-500">
              <div className="text-center">
                <User className="h-10 w-10 sm:h-12 sm:w-12 mx-auto mb-2 text-gray-400" />
                <p className="text-xs sm:text-sm">Select a mentor from the list to view messages</p>
              </div>
            </div>
          ) : (
            <>
              {error && (
                <div className="bg-red-50 border border-red-200 text-red-800 px-3 sm:px-4 py-2 sm:py-3 rounded-lg mb-3 sm:mb-4 text-xs sm:text-sm">
                  <div className="flex">
                    <div className="py-1">
                      <svg className="h-4 w-4 sm:h-5 sm:w-5 text-red-500 mr-2 sm:mr-3 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                      </svg>
                    </div>
                    <div>
                      <p className="font-bold">Error</p>
                      <p>{error}</p>
                    </div>
                  </div>
                </div>
              )}

              <ScrollArea className="h-72 sm:h-80 w-full p-3 sm:p-4 border rounded-lg mb-3 sm:mb-4" ref={scrollAreaRef}>
                {isLoading ? (
                  <div className="space-y-3 p-2">
                    {Array.from({ length: 4 }).map((_, index) => (
                      <div
                        key={`mentor-messages-loading-${index}`}
                        className={`flex ${index % 2 === 0 ? 'justify-start' : 'justify-end'}`}
                      >
                        <div className="max-w-[85%] sm:max-w-[75%] space-y-2">
                          <ShimmerSkeleton className="h-4 w-40 sm:w-56" />
                          <ShimmerSkeleton className="h-4 w-28 sm:w-40" />
                        </div>
                      </div>
                    ))}
                  </div>
                ) : messages.length === 0 && !error ? (
                  <div className="flex items-center justify-center h-full text-xs sm:text-sm text-gray-400 py-12">
                    No messages yet. Start the conversation!
                  </div>
                ) : (
                  <div className="space-y-3 sm:space-y-4">
                    {messages.map((message) => {
                      const isUserMessage = message.senderRole === 'student';
                      
                      return (
                        <div 
                          key={message.id}
                          className={`flex ${isUserMessage ? 'justify-end' : 'justify-start'}`}
                        >
                          <div 
                            className={`max-w-[88%] sm:max-w-[80%] p-2.5 sm:p-3 rounded-lg ${
                              isUserMessage 
                                ? 'bg-blue-500 text-white rounded-tr-none' 
                                : 'bg-gray-100 text-gray-800 rounded-tl-none'
                            }`}
                          >
                            <div className="text-xs sm:text-sm break-words">{message.content}</div>
                            <div 
                              className={`flex items-center gap-1 text-[10px] sm:text-xs mt-1 ${
                                isUserMessage ? 'text-blue-100' : 'text-gray-500'
                              }`}
                            >
                              <span>
                                {new Date(message.timestamp).toLocaleTimeString([], {
                                  hour: '2-digit',
                                  minute: '2-digit'
                                })}
                              </span>
                              {isUserMessage && (
                                <span className="flex items-center" title={message.readAt ? 'Read' : 'Sent'}>
                                  {message.readAt ? (
                                    <span className="font-bold">✓✓</span>
                                  ) : (
                                    <span>✓</span>
                                  )}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </ScrollArea>

              {/* Message input */}
              <div className="flex gap-2 mt-2 sm:mt-4">
                <Input
                  placeholder="Type your message..."
                  value={newMessage}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) => setNewMessage(e.target.value)}
                  onKeyDown={(e: React.KeyboardEvent<HTMLInputElement>) => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      sendMessage();
                    }
                  }}
                  disabled={isSending}
                  className="flex-1 text-xs sm:text-sm"
                />
                <Button 
                  onClick={sendMessage}
                  disabled={isSending || !newMessage.trim()}
                  size="sm"
                  className="px-3 sm:px-4"
                >
                  {isSending ? (
                    <RefreshCw className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                </Button>
              </div>
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
