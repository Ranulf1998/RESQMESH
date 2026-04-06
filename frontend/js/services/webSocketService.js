// WebSocket Service - Handles real-time updates from backend
class WebSocketService {
    constructor() {
        this.socket = null;
        this.reconnectAttempts = 0;
        this.maxReconnectAttempts = 10;
        this.reconnectDelay = 3000;
        this.messageHandlers = [];
        this.isConnected = false;
        this.shouldReconnect = true;
        this.heartbeatInterval = null;
        this.pingTimeout = null;
    }

    init() {
        const token = localStorage.getItem('resqmesh_token');
        if (!token) {
            console.log('No token found, WebSocket not initialized');
            return;
        }
        
        // Close existing socket
        if (this.socket) {
            this.socket.close();
        }
        
        const wsUrl = `${this.getWebSocketUrl()}?token=${token}`;
        
        try {
            this.socket = new WebSocket(wsUrl);
            
            // Connection timeout (5 seconds)
            const connectionTimeout = setTimeout(() => {
                if (this.socket && this.socket.readyState !== WebSocket.OPEN) {
                    console.log('WebSocket connection timeout');
                    this.socket.close();
                }
            }, 5000);
            
            this.socket.onopen = () => {
                clearTimeout(connectionTimeout);
                console.log('WebSocket connected');
                this.isConnected = true;
                this.reconnectAttempts = 0;
                this.updateStatusIndicator(true);
                
                // Send authentication
                this.send('auth', { token: token });
                
                // Start heartbeat to keep connection alive
                this.startHeartbeat();
            };
            
            this.socket.onmessage = (event) => {
                try {
                    const data = JSON.parse(event.data);
                    this.handleMessage(data);
                    
                    // Reset heartbeat on any message
                    this.resetHeartbeat();
                } catch (error) {
                    console.error('Error parsing WebSocket message:', error);
                }
            };
            
            this.socket.onerror = (error) => {
                console.error('WebSocket error:', error);
                this.updateStatusIndicator(false);
            };
            
            this.socket.onclose = (event) => {
                console.log('WebSocket disconnected, code:', event.code, 'reason:', event.reason);
                this.isConnected = false;
                this.updateStatusIndicator(false);
                this.stopHeartbeat();
                
                // Don't reconnect if intentionally closed or logged out
                if (this.shouldReconnect && event.code !== 1000) {
                    this.attemptReconnect();
                }
            };
            
        } catch (error) {
            console.error('WebSocket init error:', error);
            this.attemptReconnect();
        }
    }

    startHeartbeat() {
        this.stopHeartbeat();
        
        // Send ping every 25 seconds
        this.heartbeatInterval = setInterval(() => {
            if (this.isConnected && this.socket?.readyState === WebSocket.OPEN) {
                this.send('ping', { timestamp: Date.now() });
                
                // Set timeout for pong response
                this.pingTimeout = setTimeout(() => {
                    console.log('Ping timeout - no pong received');
                    this.socket?.close();
                }, 5000);
            }
        }, 25000);
    }

    resetHeartbeat() {
        if (this.pingTimeout) {
            clearTimeout(this.pingTimeout);
            this.pingTimeout = null;
        }
    }

    stopHeartbeat() {
        if (this.heartbeatInterval) {
            clearInterval(this.heartbeatInterval);
            this.heartbeatInterval = null;
        }
        if (this.pingTimeout) {
            clearTimeout(this.pingTimeout);
            this.pingTimeout = null;
        }
    }

    getWebSocketUrl() {
        const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
        const host = window.location.hostname;
        const port = '5000';
        return `${protocol}//${host}:${port}`;
    }

    handleMessage(data) {
        console.log('WebSocket message received:', data.type);
        
        // Handle pong response
        if (data.type === 'pong') {
            this.resetHeartbeat();
            return;
        }
        
        // Trigger cloud sync to refresh data
        if (window.cloudSync) {
            window.cloudSync.syncAll();
        }
        
        // Show toast notification for important events
        if (window.showToast && data.type !== 'NODE_HEARTBEAT') {
            switch (data.type) {
                case 'NEW_DISTRESS_SIGNAL':
                    window.showToast(`🚨 NEW DISTRESS SIGNAL: ${data.signal?.reason || 'Emergency'} from ${data.signal?.name || 'Anonymous'}`, 'error');
                    break;
                case 'ASSIGNMENT_CREATED':
                    window.showToast(`📋 TEAM DISPATCHED: ${data.assignment?.team_name || 'A team'} has been assigned`, 'info');
                    break;
                case 'MISSION_COMPLETE':
                    window.showToast(`✅ MISSION COMPLETE: Mission #${data.assignment?.id} completed successfully`, 'success');
                    break;
                case 'ASSIGNMENT_UPDATE':
                    window.showToast(`Assignment ${data.assignment?.id} updated to ${data.assignment?.status}`, 'info');
                    break;
                case 'DISTRESS_SIGNAL_UPDATE':
                    window.showToast(`Distress signal ${data.signal?.id} updated to ${data.signal?.status}`, 'info');
                    break;
                case 'NODE_STATUS':
                    if (data.node?.status === 'offline' || data.node?.status === 'inactive') {
                        window.showToast(`⚠️ Node ${data.node?.name} went offline`, 'error');
                    } else if (data.node?.status === 'online' || data.node?.status === 'active') {
                        window.showToast(`✅ Node ${data.node?.name} is back online`, 'success');
                    }
                    break;
                case 'TEAM_STATUS':
                    window.showToast(`Team ${data.team?.name} is now ${data.team?.status}`, 'info');
                    break;
                case 'TEAM_UPDATED':
                    window.showToast(`Team ${data.team?.name} has been updated`, 'info');
                    break;
                case 'TEAM_MEMBER_ADDED':
                    window.showToast(`New member added to team`, 'info');
                    break;
                case 'TEAM_MEMBER_UPDATED':
                    window.showToast(`Team member information updated`, 'info');
                    break;
                default:
                    // Don't log unknown messages to avoid console spam
                    break;
            }
        }
        
        // Dispatch custom event for controllers to handle
        window.dispatchEvent(new CustomEvent('websocketMessage', { detail: data }));
        
        // Call registered handlers
        this.messageHandlers.forEach(handler => {
            try {
                handler(data);
            } catch (error) {
                console.error('Error in message handler:', error);
            }
        });
    }

    updateStatusIndicator(connected) {
        const indicator = document.getElementById('ws-status');
        if (indicator) {
            indicator.className = connected ? 'status-connected' : 'status-disconnected';
            indicator.title = connected ? 'Real-time updates active' : 'Real-time updates unavailable';
        }
    }

    attemptReconnect() {
        if (!this.shouldReconnect) return;
        
        if (this.reconnectAttempts < this.maxReconnectAttempts) {
            this.reconnectAttempts++;
            // Exponential backoff: 3s, 6s, 12s, 24s, etc. (capped at 60s)
            const delay = Math.min(this.reconnectDelay * Math.pow(1.5, this.reconnectAttempts - 1), 60000);
            console.log(`Reconnecting in ${Math.round(delay)}ms... (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
            
            setTimeout(() => {
                this.init();
            }, delay);
        } else {
            console.log('Max reconnection attempts reached');
            if (window.showToast) {
                window.showToast('Unable to establish real-time connection. Please refresh the page.', 'warning');
            }
        }
    }

    send(type, data = {}) {
        if (this.socket && this.socket.readyState === WebSocket.OPEN) {
            this.socket.send(JSON.stringify({ type, ...data }));
            return true;
        }
        console.warn('WebSocket not connected, message not sent');
        return false;
    }

    subscribe(eventType, callback) {
        this.messageHandlers.push((data) => {
            if (data.type === eventType) {
                callback(data);
            }
        });
    }

    unsubscribe(callback) {
        const index = this.messageHandlers.indexOf(callback);
        if (index > -1) {
            this.messageHandlers.splice(index, 1);
        }
    }

    checkConnection() {
        return this.isConnected && this.socket && this.socket.readyState === WebSocket.OPEN;
    }

    // Emergency events
    subscribeToEmergencies(callback) {
        this.subscribe('NEW_DISTRESS_SIGNAL', callback);
        this.subscribe('DISTRESS_SIGNAL_UPDATE', callback);
    }

    // Assignment events
    subscribeToAssignments(callback) {
        this.subscribe('ASSIGNMENT_CREATED', callback);
        this.subscribe('ASSIGNMENT_UPDATE', callback);
        this.subscribe('MISSION_COMPLETE', callback);
    }

    // Node events
    subscribeToNodes(callback) {
        this.subscribe('NODE_STATUS', callback);
        this.subscribe('NODE_HEARTBEAT', callback);
    }

    // Team events
    subscribeToTeams(callback) {
        this.subscribe('TEAM_STATUS', callback);
        this.subscribe('TEAM_UPDATED', callback);
        this.subscribe('TEAM_MEMBER_ADDED', callback);
        this.subscribe('TEAM_MEMBER_UPDATED', callback);
    }

    // Close connection
    disconnect() {
        this.shouldReconnect = false;
        this.stopHeartbeat();
        if (this.socket) {
            this.socket.close(1000, 'User logout');
            this.socket = null;
        }
        this.isConnected = false;
    }
}

// Create global instance
window.webSocketService = new WebSocketService();