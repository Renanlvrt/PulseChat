import socket
import threading
import sys
import os
import time

# Default at initialization
current_mode = "broadcast"  # broadcast, group:<name>, or private:<username>
download_protocol = "tcp"  # Default
mode_lock = threading.Lock()

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
# Continuously receive messages from the server
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def receive_messages(client_socket, username):
    global current_mode
    while True:
        try:
            data = client_socket.recv(4096)
            if not data:
                break
            
            # Try to decode as text first
            try:
                message = data.decode()
            except UnicodeDecodeError:
                # Binary data received unexpectedly (signaling file download)
                continue
            
            # Check if it's a file download header
            if message.startswith("FileDownload:"):
                # Header might include some file bytes after \n
                header_end = message.find('\n') # header: "FileDownload:filename:size\n"
                if header_end == -1:
                    # Incomplete header, need more data
                    continue
                # extract filename and size from header
                header = message[:header_end]
                parts = header.split(':')
                filename = parts[1]
                file_size = int(parts[2])
                
                # Create folder [usename] if not existing
                os.makedirs(username, exist_ok=True)
                filepath = os.path.join(username, filename)
                
                # Get any file bytes that came with the header
                file_data = data[header_end + 1:]  # Bytes after \n
                
                # Receive remaining file bytes
                while len(file_data) < file_size:
                    chunk = client_socket.recv(4096)
                    if not chunk:
                        break
                    file_data += chunk
                
                # Write exactly file_size bytes
                with open(filepath, 'wb') as f:
                    f.write(file_data[:file_size])
                
                # Check for any messages that came after the file
                leftover = file_data[file_size:]
                
                print(f"\nDownloaded: {filename} ({file_size} bytes)")
                print(f"Saved to: {filepath}")
                # Print any missed messages that came during download
                if leftover:
                    try:
                        missed = leftover.decode()
                        if missed.strip():
                            print(f"\n[Missed during download]: {missed}")
                    except:
                        pass
            # print all messages except our self sent messages
            else:
                if not message.startswith("You:"):
                    print(f"\n{message}")
            
            # Show text layout (for better user experience)
            if not message.startswith('You:'):
                with mode_lock:
                    if current_mode == "broadcast":
                        print(f"[broadcast]> ", end='', flush=True)
                    elif current_mode.startswith("group:"):
                        group_name = current_mode.split(":", 1)[1]
                        print(f"[{group_name}]> ", end='', flush=True)
                    else:
                        print(f"> ", end='', flush=True)
        except Exception as e:
            break

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
# Input / send messages to the server
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def send_messages(client_socket, username):
    global current_mode
    while True:
        try:
            with mode_lock:
                if current_mode == "broadcast":
                    mode = "[broadcast]> "
                elif current_mode.startswith("group:"):
                    group_name = current_mode.split(":", 1)[1]
                    mode = f"[{group_name}]> "
                else:
                    mode = "> "
            
            message = input(mode).strip()
            
            if message.lower() == '/quit':
                client_socket.send(b"/quit")
                break
            
            # Help command
            if message == "/help":
                print("\nCommands:")
                print("  /msg <user> <msg>       - Private message (unicast)")
                print("  /msgto <u1,u2> <msg>    - Message to multiple users")
                print("  /join <group>           - Create/join a group")
                print("  /leave <group>          - Leave a group")
                print("  /chat <group>           - Switch to group chat mode")
                print("  /broadcast              - Switch to broadcast mode")
                print("  /group <g> <msg>        - Send message to group")
                print("  /groups                 - List all groups")
                print("  /list                   - List online users")
                print("  /protocol <tcp or udp>  - Set download protocol")
                print("  /protocol               - Show current download protocol")
                print("  /download <filename>    - Download file (uses selected protocol)")
                print("  /quit                   - Exit")
                print("  /help                   - Shows all commands\n")
                continue
            
            #"""""""""""""""""""""""""""""""""""""""""""""""
            # Set download protocol
            #"""""""""""""""""""""""""""""""""""""""""""""""
            if message.startswith("/protocol "):
                protocol_select = message.split(' ', 1)[1].strip().lower()
                if protocol_select in ["tcp", "udp"]:
                    global download_protocol
                    download_protocol = protocol_select
                    print(f"Download protocol set to {protocol_select.upper()}")
                else:
                    print("Usage: /protocol <tcp or udp>")
                continue
            # show current protocol
            elif message == "/protocol":
                print(f"Current download protocol: {download_protocol.upper()}")
                continue
            
            #"""""""""""""""""""""""""""""""""""""""""""""""
            # Download file via UDP
            #"""""""""""""""""""""""""""""""""""""""""""""""
            if message.startswith("/download ") and download_protocol == "udp":
                filename = message.split(' ', 1)[1].strip()
                
                # Create UDP socket and bind to random port
                udp_socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                udp_socket.bind(('', 0))  # 0 means random available port
                port_number = udp_socket.getsockname()[1]
                
                # Tell server to send via UDP protocol
                client_socket.send(f"/downloadudp {filename} {port_number}".encode())
            
            #"""""""""""""""""""""""""""""""""""""""""""""""
            # Message to multiple users with option to create group
            #"""""""""""""""""""""""""""""""""""""""""""""""
            if message.startswith("/msgto "):
                parts = message.split(' ', 2)
                if len(parts) >= 3:
                    recipients_str = parts[1]
                    client_socket.send(message.encode())
                    # Wait a moment for server response
                    time.sleep(0.3) # Making sure message is sent
                    
                    # Ask if user wants to create a group
                    create = input("Create a group with these users? (y/n): ").strip().lower()
                    if create == 'y':
                        group_name = input("Enter group name: ").strip()
                        if group_name:
                            # Join the group ourselves
                            client_socket.send(f"/join {group_name}".encode())
                            time.sleep(0.2)
                            # invite others by having the server add them
                            client_socket.send(f"/invite {group_name} {recipients_str}".encode())
                            print(f"Group '{group_name}' created! Use /chat {group_name} to switch to it.")
                else:
                    client_socket.send(message.encode())
                continue
            
            # Switch to broadcast mode
            if message == "/broadcast":
                with mode_lock:
                    current_mode = "broadcast"
                print("Switched to broadcast mode")
                continue
            
            # Switch to group chat mode
            if message.startswith("/chat "):
                group_name = message.split(' ', 1)[1].strip()
                with mode_lock:
                    current_mode = f"group:{group_name}"
                print(f"Switched to group chat: {group_name}")
                print("Messages will be sent to this group. Use /broadcast to switch back.")
                continue
            
            # If in group mode and NOT a command, auto-prefix with /group
            with mode_lock:
                if current_mode.startswith("group:"):
                    if not message.startswith("/"):
                        # Regular message in group mode -> send to group
                        group_name = current_mode.split(":", 1)[1]
                        message = f"/group {group_name} {message}"
                    # Commands starting with / are sent to server as-is
            
            if message:
                client_socket.send(message.encode())
        except:
            break

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
Main function to start the client
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def main(username, hostname, port):
    # start a tcp socket
    client_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    
    try:
        print(f"Connecting to {hostname}:{port}...")
        client_socket.connect((hostname, port))
        
        # receive a welcome message from server
        welcome = client_socket.recv(1024).decode()
        print(f"Server: {welcome}\n")
        
        client_socket.send(username.encode())
        response = client_socket.recv(1024).decode()
        
        # retreive username initial input and verify if username is not taken
        if "taken" in response.lower():
            print("Username already taken!")
            return
        
        print("Connected! Type /help for all commands.\n")
        
        # Create two new threads for all received/sent messages
        recv_thread = threading.Thread(
            target=receive_messages, 
            args=(client_socket, username), 
            daemon=True
        )
        send_thread = threading.Thread(
            target=send_messages, 
            args=(client_socket, username), 
            daemon=True
        )
        
        recv_thread.start()
        send_thread.start()
        
        send_thread.join()
        
    except ConnectionRefusedError:
        print(f"ERROR: Could not connect to {hostname}:{port}")
    except Exception as e:
        print(f"Connection error: {e}")
    finally:
        client_socket.close()
        print("Disconnected.")


if __name__ == "__main__":
    if len(sys.argv) != 4:
        print("Usage: python client.py <username> <hostname> <port>")
        sys.exit(1)
    username, hostname, port = sys.argv[1], sys.argv[2], int(sys.argv[3])
    main(username, hostname, port)

