const canvas = document.getElementById("canvas");
const ctx = canvas.getContext("2d");

canvas.width = window.innerWidth;
canvas.height = window.innerHeight;

let particlesArray = [];
const count = 120; // Tăng nhẹ số lượng hạt cho đẹp

// Đối tượng lưu vị trí chuột
const mouse = {
    x: null,
    y: null,
    radius: 150 // Khoảng cách mà chuột bắt đầu đẩy hạt
};

window.addEventListener('mousemove', function(event) {
    mouse.x = event.x;
    mouse.y = event.y;
});

// Reset vị trí chuột khi ra khỏi màn hình để hạt không bị đẩy mãi
window.addEventListener('mouseout', function() {
    mouse.x = null;
    mouse.y = null;
});

class Particle {
    constructor() {
        this.x = Math.random() * canvas.width;
        this.y = Math.random() * canvas.height;
        this.size = Math.random() * 2 + 1;
        // Giảm tốc độ xuống (0.5 thay vì 1.5) để trông chuyên nghiệp hơn
        this.speedX = Math.random() * 1 - 0.5;
        this.speedY = Math.random() * 1 - 0.5;
        this.baseX = this.x; // Lưu vị trí gốc để tính toán nếu cần
        this.baseY = this.y;
    }

    update() {
        // Kiểm tra tương tác với chuột
        let dx = mouse.x - this.x;
        let dy = mouse.y - this.y;
        let distance = Math.sqrt(dx * dx + dy * dy);
        
        if (distance < mouse.radius) {
            // Tính toán lực đẩy
            let forceDirectionX = dx / distance;
            let forceDirectionY = dy / distance;
            let force = (mouse.radius - distance) / mouse.radius;
            let directionX = forceDirectionX * force * 5; // Độ mạnh của cú đẩy
            let directionY = forceDirectionY * force * 5;

            this.x -= directionX;
            this.y -= directionY;
        } else {
            // Di chuyển tự nhiên chậm rãi
            this.x += this.speedX;
            this.y += this.speedY;
        }

        // Bật lại khi chạm cạnh màn hình
        if (this.x > canvas.width || this.x < 0) this.speedX *= -1;
        if (this.y > canvas.height || this.y < 0) this.speedY *= -1;
    }

    draw() {
        ctx.fillStyle = "rgba(255, 255, 255, 0.8)";
        ctx.beginPath();
        ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
        ctx.fill();
    }
}

function init() {
    particlesArray = [];
    for (let i = 0; i < count; i++) {
        particlesArray.push(new Particle());
    }
}

function handleParticles() {
    for (let i = 0; i < particlesArray.length; i++) {
        particlesArray[i].update();
        particlesArray[i].draw();

        for (let j = i; j < particlesArray.length; j++) {
            const dx = particlesArray[i].x - particlesArray[j].x;
            const dy = particlesArray[i].y - particlesArray[j].y;
            const distance = Math.sqrt(dx * dx + dy * dy);

            // Vẽ đường kẻ nối
            if (distance < 150) {
                ctx.beginPath();
                // Độ đậm nhạt của đường kẻ dựa trên khoảng cách
                ctx.strokeStyle = `rgba(255, 255, 255, ${1 - distance / 150})`;
                ctx.lineWidth = 0.8;
                ctx.moveTo(particlesArray[i].x, particlesArray[i].y);
                ctx.lineTo(particlesArray[j].x, particlesArray[j].y);
                ctx.stroke();
                ctx.closePath();
            }
        }
    }
}

function animate() {
    // Làm sạch canvas
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    handleParticles();
    requestAnimationFrame(animate);
}

window.addEventListener("resize", function() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    init();
});

init();
animate();