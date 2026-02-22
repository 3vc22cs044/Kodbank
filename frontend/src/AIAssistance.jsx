import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { Plus, MessageSquare, User, Bot, Send, ArrowLeft, LayoutDashboard, Loader2 } from 'lucide-react';

const AIAssistance = ({ onBack, userName }) => {
    const [input, setInput] = useState('');
    const [loading, setLoading] = useState(false);
    const [messages, setMessages] = useState([
        { role: 'bot', content: `Hello ${userName}! I am Darshan AI, your personal banking assistant. How can I help you today?` }
    ]);
    const chatEndRef = useRef(null);

    const scrollToBottom = () => {
        chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
    };

    useEffect(() => {
        scrollToBottom();
    }, [messages, loading]);

    const handleSend = async (e) => {
        e.preventDefault();
        if (!input.trim() || loading) return;

        const userMessage = { role: 'user', content: input };
        const newMessages = [...messages, userMessage];
        setMessages(newMessages);
        setInput('');
        setLoading(true);

        try {
            const response = await axios.post('http://localhost:5000/api/ai/chat', {
                messages: newMessages
            });

            setMessages(prev => [...prev, {
                role: 'bot',
                content: response.data.reply
            }]);
        } catch (err) {
            console.error('Chat Error:', err);
            setMessages(prev => [...prev, {
                role: 'bot',
                content: "Sorry, I'm having trouble connecting to my brain right now. Please make sure the backend server is running!"
            }]);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="ai-container fade-in">
            {/* Sidebar */}
            <div className="ai-sidebar">
                <div className="new-chat-btn">
                    <Plus size={16} /> New chat
                </div>

                <div style={{ flex: 1, marginTop: '20px' }}>
                    <div className="chat-history-item" style={{ background: 'rgba(255, 255, 255, 0.1)' }}>
                        <MessageSquare size={16} /> Banking Advice
                    </div>
                    <div className="chat-history-item">
                        <MessageSquare size={16} /> Transfer Help
                    </div>
                    <div className="chat-history-item">
                        <MessageSquare size={16} /> Account Security
                    </div>
                </div>

                <div className="chat-history-item" onClick={onBack} style={{ marginTop: 'auto', color: 'var(--accent)' }}>
                    <LayoutDashboard size={16} /> Back to Dashboard
                </div>
            </div>

            {/* Main Chat Area */}
            <div className="ai-main">
                <header className="ai-header">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <Bot className="text-accent" size={20} />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 600 }}>Darshan AI Assistance</span>
                            <span style={{ fontSize: '0.65rem', color: 'var(--accent)', opacity: 0.8 }}>Powered by GPT-OSS (WebGPU ready)</span>
                        </div>
                    </div>
                    <button onClick={onBack} className="btn-primary" style={{ padding: '6px 12px', fontSize: '0.8rem', background: 'transparent', border: '1px solid var(--glass-border)' }}>
                        <ArrowLeft size={14} style={{ marginRight: '5px' }} /> Exit
                    </button>
                </header>

                <div className="chat-window">
                    {messages.map((msg, idx) => (
                        <div key={idx} className={`message-row ${msg.role === 'bot' ? 'ai-msg' : ''}`}>
                            <div className="message-content">
                                <div className={`avatar ${msg.role === 'user' ? 'user-avatar' : 'bot-avatar'}`}>
                                    {msg.role === 'user' ? <User size={18} color="white" /> : <Bot size={18} color="white" />}
                                </div>
                                <div style={{ lineHeight: '1.6', fontSize: '1rem', whiteSpace: 'pre-wrap' }}>
                                    {msg.content}
                                </div>
                            </div>
                        </div>
                    ))}
                    {loading && (
                        <div className="message-row ai-msg">
                            <div className="message-content">
                                <div className="avatar bot-avatar">
                                    <Bot size={18} color="white" />
                                </div>
                                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    <Loader2 className="animate-spin" size={16} />
                                    <span style={{ color: '#acacbe', fontStyle: 'italic' }}>Darshan AI is thinking...</span>
                                </div>
                            </div>
                        </div>
                    )}
                    <div ref={chatEndRef} />
                </div>

                <div className="input-area">
                    <form className="input-container" onSubmit={handleSend}>
                        <input
                            type="text"
                            className="chat-input"
                            placeholder="Send a message..."
                            value={input}
                            onChange={(e) => setInput(e.target.value)}
                            disabled={loading}
                        />
                        <button type="submit" className="send-btn" disabled={loading || !input.trim()}>
                            {loading ? <Loader2 className="animate-spin" size={18} /> : <Send size={18} />}
                        </button>
                    </form>
                </div>

                <div style={{ textAlign: 'center', fontSize: '0.75rem', color: '#acacbe', paddingBottom: '12px' }}>
                    Darshan AI can make mistakes. Consider checking important information.
                </div>
            </div>
        </div>
    );
};

export default AIAssistance;
