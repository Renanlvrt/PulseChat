import socket
import threading
import sys
import os
from datetime import datetime


# Global variables
# source: https://stackoverflow.com/questions/4906977/how-can-i-access-environment-variables-in-python
SHARED_FOLDER = os.environ.get('SERVER_SHARED_FILES', 'SharedFiles')

clients = {}  # {username: (addr, socket, msg_count)}
groups = {}   # {group_name: set(usernames)}
clients_lock = threading.Lock() # locks the clients dictionary during updates to avoid collision between thread's access
groups_lock = threading.Lock()
server_running = True


# main updates shown on server side
def log(msg):
    print(f"[{datetime.now().strftime('%H:%M:%S')}] {msg}")

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
Send messages to a named group (Multicast)
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def send_to_group(sender, group_name, message):
    with groups_lock:
        if group_name not in groups:
            return False, "Group does not exist"
        members = groups[group_name].copy()
    
    with clients_lock:
        for member in members:
            if member != sender and member in clients:
                #retrieve the socket of the members
                client_socket = clients[member][1]
                try:
                    client_socket.send(f"[{group_name}] {sender}: {message}".encode())
                except:
                    pass
    return True, None

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
Send private messages (Unicast)
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def private_messages(sender, recipient, message):
    with clients_lock:
        if recipient in clients:
            client_socket = clients[recipient][1]
            try:
                client_socket.send(f"[Private] {sender}: {message}".encode())
            except Exception as e:
                print(f"Error sending a private message to {recipient}: {e}")
                # recipient user disconected unexpectedly
                del clients[recipient]
        else:
            print(f"User {recipient} not found")

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
Send a message to all users except sender (Broadcast)
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def broadcast(exclude_username, message):
    # make a copy not to disturb all the users with a long locking process and avoid errors
    with clients_lock:
        clients_copy = list(clients.items())
    for client_username, client_data in clients_copy:
        if client_username != exclude_username:
            # get the socket of the client (used for tcp communication)
            _, client_socket, _ = client_data
            try:
                client_socket.send(f"{exclude_username}: {message}".encode())
            except:
                # abrubt disconnection of a user during broadcast
                with clients_lock:
                    if client_username in clients:
                        del clients[client_username]

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
Single socket for each communication with a client
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def handle_client(conn_socket, addr):
    username = None
    """""""""""""""""""""""""""""""""""""""""""""
    New user connects to the server
    """""""""""""""""""""""""""""""""""""""""""""
    try:
        log(f"New connection from {addr}")
        
        welcome = f"Welcome from server at {datetime.now().strftime('%H:%M:%S')}"
        conn_socket.send(welcome.encode())
        
        username = conn_socket.recv(1024).decode().strip()
        
        if username in clients:
            conn_socket.send(b"Username already taken.")
            return
        conn_socket.send(b"OK")
        
        with clients_lock:
            clients[username] = (addr, conn_socket, 0)
        #braodcast announcing a new user connected
        join_msg = f"{username} has joined"
        broadcast(username, join_msg)
        log(f"{username} ({addr}) joined")
        
        """""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
        # Main loop to handle each user's messages concurrently
        """""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
        while server_running:
            try:
                message = conn_socket.recv(1024).decode().strip()
                if not message or message.lower() == "/quit":
                    break
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Private messages (Unicast)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                if message.startswith("/msg "):
                    parts = message.split(' ', 2)   #extract message from command
                    if len(parts) < 3:
                        conn_socket.send(b"Usage: /msg <username> <message>")
                        continue
                    recipient, private_msg = parts[1], parts[2]
                    private_messages(username, recipient, private_msg)
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Message to multiple users (Quick Multicast)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/msgto "):
                    parts = message.split(' ', 2)
                    if len(parts) < 3:
                        conn_socket.send(b"Usage: /msgto <user1,user2,...> <message>")
                        continue
                    recipients_str, multi_msg = parts[1], parts[2]
                    # extract the receiving users from the command
                    recipients = [recip.strip() for recip in recipients_str.split(',')]
                    sent_to = []
                    with clients_lock:
                        for recipient in recipients:
                            if recipient in clients and recipient != username:
                                # extract socket_thread to create a new connection
                                client_socket = clients[recipient][1]
                                try:
                                    client_socket.send(f"[To: {recipients_str}] {username}: {multi_msg}".encode())
                                    sent_to.append(recipient)
                                except:
                                    pass
                    #successfully delivered message
                    if sent_to:
                        conn_socket.send(f"Message sent to: {', '.join(sent_to)}".encode())
                    else:
                        conn_socket.send(b"No recipients found")
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Create/Join a named group
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/join "):
                    parts = message.split(' ', 1)
                    # if command was malformed
                    if len(parts) < 2:
                        conn_socket.send(b"Usage: /join <group_name>")
                        continue
                    group_name = parts[1].strip()
                    with groups_lock:
                        #create a group if not existing
                        if group_name not in groups:
                            # initialize an empty group
                            groups[group_name] = set()
                            conn_socket.send(f"Created and joined group '{group_name}'".encode())
                            log(f"{username} created group '{group_name}'")
                        else:
                            conn_socket.send(f"Joined group '{group_name}'".encode())
                        groups[group_name].add(username)
                        log(f"{username} joined group '{group_name}'")
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Invite user(s) to a group
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/invite "):
                    parts = message.split(' ', 2)
                    if len(parts) < 3:
                        conn_socket.send(b"Usage: /invite <group_name> <user1,user2,...>")
                        continue
                    # seperate parts of the message
                    group_name = parts[1].strip()
                    users_str = parts[2].strip()
                    users_to_add = [u.strip() for u in users_str.split(',')]
                    # adding users to the group
                    with groups_lock:
                        if group_name not in groups:
                            conn_socket.send(f"Group '{group_name}' does not exist".encode())
                            continue
                        added = []
                        for user in users_to_add:
                            if user in clients:
                                groups[group_name].add(user)
                                added.append(user)
                                # Notify the invited user
                                with clients_lock:
                                    if user in clients:
                                        try:
                                            clients[user][1].send(f"You've been added to group '{group_name}' by {username}".encode())
                                        except:
                                            pass
                            else:
                                conn_socket.send(f"'{user}' was not found".encode())
                        if added:
                            conn_socket.send(f"Added to '{group_name}': {', '.join(added)}".encode())
                            log(f"{username} invited {', '.join(added)} to group '{group_name}'")
                        else:
                            conn_socket.send(b"No users could be added")
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Leave a group
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/leave "):
                    parts = message.split(' ', 1)
                    if len(parts) < 2:
                        conn_socket.send(b"Usage: /leave <group_name>")
                        continue
                    group_name = parts[1].strip()
                    with groups_lock:
                        #leaves the group if existing and part of it
                        if group_name in groups and username in groups[group_name]:
                            groups[group_name].remove(username)
                            # Delete the group if becomes empty
                            if len(groups[group_name]) == 0:
                                del groups[group_name]
                                conn_socket.send(f"Left and deleted empty group '{group_name}'".encode())
                            else:
                                conn_socket.send(f"Left group '{group_name}'".encode())
                            log(f"{username} left group '{group_name}'")
                        else:
                            conn_socket.send(f"You are not in group '{group_name}'".encode())
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Send message to a named group (Multicast)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/group "):
                    parts = message.split(' ', 2)
                    if len(parts) < 3:
                        conn_socket.send(b"Usage: /group <group_name> <message>")
                        continue
                    group_name, group_msg = parts[1], parts[2]
                    with groups_lock:
                        if group_name not in groups:
                            conn_socket.send(f"Group '{group_name}' does not exist".encode())
                            continue
                        # Check if the user is member of the group
                        if username not in groups[group_name]:
                            conn_socket.send(f"You are not a member of '{group_name}'".encode())
                            continue
                    success, error = send_to_group(username, group_name, group_msg)
                    if not success:
                        conn_socket.send(error.encode())
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # List all groups
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message == "/groups":
                    with groups_lock:
                        if groups:
                            # display group names with number of members
                            group_list = "\n".join([f"{name} ({len(members)} members)" for name, members in groups.items()])
                            conn_socket.send(f"Available groups:\n{group_list}".encode())
                        else:
                            conn_socket.send(b"No groups exist. Create one with /join <group_name>")
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # List users
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/list"):
                    with clients_lock:
                        all_users = "\n".join(clients.keys())
                    conn_socket.send(f"List of Connected users: \n{all_users}".encode())
                    continue
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # List files in shared folder (File downloading)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message == "/files":
                    # check if the folder is missing
                    if not os.path.exists(SHARED_FOLDER):
                        conn_socket.send(b"SharedFiles was not found")
                        continue
                    # list all the files in the shared folder
                    all_files = os.listdir(SHARED_FOLDER)
                    if not all_files:
                        conn_socket.send(b"No files found in the shared folder")
                        continue
                    
                    # List the files with their sizes
                    file_list = []
                    for filename in all_files:
                        filepath = os.path.join(SHARED_FOLDER, filename)  # File path
                        size = os.path.getsize(filepath)                   # Size in bytes
                        file_list.append(f"  {filename} ({size} bytes)")    #display list+info of files
                    
                    response = f"Files ({len(all_files)} in total):\n" + "\n".join(file_list)
                    conn_socket.send(response.encode())
                    continue
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Download requested by the user (TCP protocol)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/download "):
                    parts = message.split(' ', 1)
                    if len(parts) < 2:
                        conn_socket.send(b"Usage: /download <filename>\n")
                        continue
                    filename = parts[1].strip()
                    
                    # Check if the file exists
                    filepath = os.path.join(SHARED_FOLDER, filename)
                    if not os.path.exists(filepath):
                        conn_socket.send(f"ERROR: The file '{filename}' was not found\n".encode())
                        continue
                    file_size = os.path.getsize(filepath)
                    
                    # Send header with newline delimiter to seperate header from the body (file in binary)
                    header = f"FileDownload:{filename}:{file_size}\n"   #allow the client to prepare for receiving the file
                    conn_socket.send(header.encode())
                    
                    # Send file contents in small chunks (of the binary content)
                    with open(filepath, 'rb') as f:
                        while True:
                            chunk = f.read(4096)      # Read 4KB at a time (standard tcp chunks)
                            if not chunk:
                                break
                            conn_socket.send(chunk)
    
                    log(f"{username} downloaded {filename} ({file_size} bytes)")
                    continue
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # File download using UDP protocol (command from client program and not from user itself)
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/downloadudp "):
                    parts = message.split(' ')
                    filename = parts[1]
                    # retrieve the port number and IP from the command (for UDP transfer)
                    client_port = int(parts[2])
                    client_ip = addr[0]  # Get client IP from their TCP connection
                    
                    filepath = os.path.join(SHARED_FOLDER, filename)
                    if not os.path.exists(filepath):
                        conn_socket.send(f"{filename} was not found in the directory")
                        continue
                    
                    # Create UDP socket
                    udp_socket = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                    
                    # Send file size first
                    file_size = os.path.getsize(filepath)

                    # Metadata to indicate downloading process by giving it's size in bytes.
                    udp_socket.sendto(f"SIZE:{file_size}".encode(), (client_ip, client_port))
                    
                    # Send file in chunks
                    with open(filepath, 'rb') as f:
                        seq = 0
                        while True:
                            chunk = f.read(1024)  # Smaller chunks for UDP
                            if not chunk:
                                break
                            # Include sequence number for ordering
                            packet = f"{seq}:".encode() + chunk
                            udp_socket.sendto(packet, (client_ip, client_port))
                            # to reorder the packets in arrival. souce: https://www.reddit.com/r/gamedev/comments/75pwno/how_should_i_handle_outoforder_udp_packets_on_the/
                            seq += 1
                    
                    # Tell the client's program that the transfer is complete
                    udp_socket.sendto(b"END", (client_ip, client_port))
                    udp_socket.close()
                    
                    # Informs the user of a file transfer
                    conn_socket.send(f"File sent via UDP: {filename}".encode())
                    continue

                #"""""""""""""""""""""""""""""""""""""""""""""""
                # detect wrong command inputs
                #"""""""""""""""""""""""""""""""""""""""""""""""
                elif message.startswith("/"):
                    conn_socket.send(b"Unknown command. Type /help for a list of commands.")
                    continue

                # #"""""""""""""""""""""""""""""""""""""""""""""""
                # # Broadcast to everyine except sender
                # #"""""""""""""""""""""""""""""""""""""""""""""""
                # elif message.startswith("/everyone "):
                #     parts = message.split(' ', 1)
                #     if len(parts) < 2:
                #         conn_socket.send(b"Usage: /everyone <message>")
                #         continue
                #     group_msg = parts[1]
                #     broadcast_msg = f'To everyone: {group_msg}'
                #     broadcast(username, broadcast_msg)
                
                #"""""""""""""""""""""""""""""""""""""""""""""""
                # Broadcast messages
                #"""""""""""""""""""""""""""""""""""""""""""""""
                else:
                    broadcast_msg = f"{message}"
                    broadcast(username, broadcast_msg)
                    
                    # Echo back to sender (functionality removed as broadcast is sent to all users except sender)
                    sender_message = f"You: {message}"
                    conn_socket.send(sender_message.encode())
                    
                    log(f"{username}: {message}")
                
                with clients_lock:
                    # message number count for each user (incremented for each messaeg sent)
                    if username in clients:
                        addr_stored, socket_stored, count = clients[username]
                        clients[username] = (addr_stored, socket_stored, count + 1)
                    
            except:
                break

    # Remove user from all groups when disconnected
    finally:
        with groups_lock:
            for group_name in list(groups.keys()):
                # remove user from their belonging groups
                if username in groups[group_name]:
                    groups[group_name].remove(username)
                    if len(groups[group_name]) == 0:
                        del groups[group_name]
        
        if username and username in clients:
            with clients_lock:
                del clients[username]
            leave_msg = f"{username} has left"
            broadcast(username, leave_msg)
            log(f"{username} ({addr}) disconnected")
        conn_socket.close()

"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
# Create a TCP server socket to listen for all incoming connections
"""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""""
def start_server(port):
    server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    # source: https://stackoverflow.com/questions/72319941/what-do-socket-sol-socket-and-socket-so-reuseaddr-in-python
    server_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1) # allows the server to reuse (accept connections) the same ip and port
    server_socket.bind(('', port))
    server_socket.listen(5) # accept up to 5 connections in the queue.  (5 not to be overloaded)
    
    log(f"Server ready on port {port}")
    
    #create a new thread for each connection with the server
    while server_running:
        conn_socket, addr = server_socket.accept()
        client_thread = threading.Thread(target=handle_client, args=(conn_socket, addr), daemon=True)
        client_thread.start()
    
    server_socket.close()


if __name__ == "__main__":
    if len(sys.argv) != 2:
        print("Usage: python server.py <port>")
        sys.exit(1)
    
    port = int(sys.argv[1])
    try:
        start_server(port)
    except KeyboardInterrupt:
        server_running = False
        log("Server stopped")
