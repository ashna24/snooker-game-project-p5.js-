/*
Game Design:
The snooker application was built using Matter.js for physics simulation and p5.js for rendering visuals and handling user interaction. A mouse-based system was used for cue ball placement and cue stick shooting, allowing for more intuitive interaction. The cue ball needs to be manually placed by the user. After clicking the 'C' key a ghost ball appears, the user decides the placement and clicks placing the cue ball exclusively within the "D" zone. This replicates real snooker rules and provides the player with complete control.

The cue stick is made by Matter.js and functions only when the cue ball is placed and has come to a stop. The cue stick can be aimed at an adjustable angle using the left and right arrow keys on the keyboard. To enable both mouse and keyboard interaction for the cue stick, I've ensured that the cue stick shoots only when the mouse is clicked. This strategy separates targeting (via keyboard) from shooting (via mouse), making the interaction intuitive yet skill-based.

The cue stick disappears after each shot and reappears after the cue ball comes to a halt. If the cue ball is potted, it is removed and the player must use the mouse again to position it in the D zone. This technique simulates realistic snooker while preventing unfair re-shoots.

Extension Feature: Flashlight Mode
To meet the extension requirements, I have incorporated a Flashlight Mode. It must be enabled with the 'F' key. When active, the entire table dims except for a circular light centered around the cue ball, which simulates a spotlight or torch effect.

This mode is unique since it incorporates a visual challenge. Players must rely on memory and angle assessment because only a portion of the table is visible once the player is playing in this mode. This has a direct impact on gameplay difficulty through restricted vision making it unique and challenging.

The flashlight is drawn around the cue ball with 'erase()' and 'noErase()' to 'cut a hole' in the black overlay, visually enhancing focus on the active region.

The application monitors fouls when two colored balls are potted consecutively if the reds remain on the table, detects cue ball potting, and tracks collisions with cushions or other balls. When a foul is detected, clear on-screen messages are provided, ensuring all important feedback remains within the game canvas.

Conclusion:
The application facilitates accurate cue ball placement and intuitive shooting through mouse and key interaction. A novel torch mode effectively restricts visibility, providing a challenging aspect not commonly found in regular snooker games. On-screen instructions and feedback improve the user experience. All basic elements are included and the extension contributes additional gameplay value with its unique and visually captivating design.
*/

//---------------------------------CODE--------------------------------//

let Engine = Matter.Engine,
  Render = Matter.Render,
  World = Matter.World,
  Bodies = Matter.Bodies,
  Body = Matter.Body,
  Constraint = Matter.Constraint,
  Mouse = Matter.Mouse,
  MouseConstraint = Matter.MouseConstraint;

//global variables
let engine;
let poolTable;
let redBalls;
let pinkBall;
let blueBall;
let blackBall;
let greenBall;
let orangeBall;
let yellowBall;

let mouseConstraint;
let ballDia;

let redStartPositions = [];
let colouredStartPositions = [];
let colouredBalls = [];

let pockets = [];

let cueStick = null;
let cueVisible = false;
let cueAngle = 0;

let power = 0.0005;
let maxPower = 0.0025;
let minPower = 0.0002;

let collisionMessage = "";
let messageStartFrame = 0;
let messageDisplayDuration = 30;

let lastPottedWasColoured = false;
let colouredPotError = false;
let colouredErrorFrame = 0;

let placingCueBall = false;
let cueBall = null;

let flashlightMode = false;

function setup() {
  let canvas = createCanvas(1400, 800);
  engine = Engine.create();

  engine.gravity.y = 0;

  let canvasMouse = Mouse.create(canvas.elt);
  canvasMouse.pixelRatio = pixelDensity();

  mouseConstraint = MouseConstraint.create(engine, {
    mouse: canvasMouse,
    constraint: {
      stiffness: 0.2,
      render: { visible: false }
    }
  });

  poolTable = new PoolTable(200, 150, 1000);
  ballDia = poolTable.tableW / 36;

  pockets = [
    { x: poolTable.tableX + 13, y: poolTable.tableY + 15 },
    { x: poolTable.tableX + poolTable.tableL / 2, y: poolTable.tableY + 12 },
    { x: poolTable.tableX + poolTable.tableL - 13, y: poolTable.tableY + 13 },
    { x: poolTable.tableX + 13, y: poolTable.tableY + poolTable.tableW - 15 },
    { x: poolTable.tableX + poolTable.tableL / 2, y: poolTable.tableY + poolTable.tableW - 12 },
    { x: poolTable.tableX + poolTable.tableL - 13, y: poolTable.tableY + poolTable.tableW - 13 }
  ];

  // Initializing all the balls
  redBalls = new BallSet(poolTable.tableX + poolTable.tableL * 0.75, poolTable.tableY + poolTable.tableW / 2, ballDia);
  pinkBall = new Ball(poolTable.tableX + poolTable.tableL * 0.75 - ballDia * Math.sqrt(3) / 2, poolTable.tableY + poolTable.tableW / 2, ballDia / 2, 'pink');
  blueBall = new Ball(width / 2, height / 2, ballDia / 2, 'blue');
  blackBall = new Ball(poolTable.tableX + poolTable.tableL - 150, height / 2, ballDia / 2, 'black');
  greenBall = new Ball(poolTable.tableX + poolTable.tableL * 0.25, poolTable.tableY + poolTable.tableW / 2 - poolTable.tableW / 6, ballDia / 2, 'green');
  orangeBall = new Ball(poolTable.tableX + poolTable.tableL * 0.25, poolTable.tableY + poolTable.tableW / 2, ballDia / 2, 'orange');
  yellowBall = new Ball(poolTable.tableX + poolTable.tableL * 0.25, poolTable.tableY + poolTable.tableW / 2 + poolTable.tableW / 6, ballDia / 2, 'yellow');

  colouredBalls = [pinkBall, blueBall, blackBall, greenBall, orangeBall, yellowBall];

  //stroing positions of the balls
  for (let ball of redBalls.getBodies()) {
    redStartPositions.push({ x: ball.position.x, y: ball.position.y });
  }

  for (let ball of colouredBalls) {
    colouredStartPositions.push({ x: ball.body.position.x, y: ball.body.position.y });
  }

  let allBodies = [...poolTable.getCushions(), ...redBalls.getBodies(), pinkBall.body, blueBall.body, blackBall.body, greenBall.body,
  orangeBall.body,
  yellowBall.body];

  World.add(engine.world, allBodies);

  // Collision detection logic for cue ball
  Matter.Events.on(engine, 'collisionStart', function (event) {
    for (let i = 0; i < event.pairs.length; i++) {
      let bodyA = event.pairs[i].bodyA;
      let bodyB = event.pairs[i].bodyB;

      function isCueBall(body) {
        return cueBall && cueBall.body && body === cueBall.body;
      }

      // Checking cue-red collisions
      let redArray = redBalls.getBodies();
      for (let j = 0; j < redArray.length; j++) {
        let red = redArray[j];
        if ((isCueBall(bodyA) && bodyB === red) || (isCueBall(bodyB) && bodyA === red)) {
          collisionMessage = "CUE BALL COLLIDED WITH A RED BALL";
          messageStartFrame = frameCount;
        }
      }

      // Checking cue-coloured collisions
      for (let j = 0; j < colouredBalls.length; j++) {
        let colour = colouredBalls[j];
        if ((isCueBall(bodyA) && bodyB === colour.body) || (isCueBall(bodyB) && bodyA === colour.body)) {
          collisionMessage = "CUE BALL COLLIDED WITH A COLOURED BALL";
          messageStartFrame = frameCount;
        }
      }

      // Checking cue-cushion collisions
      let cushionArray = poolTable.getCushions();
      for (let j = 0; j < cushionArray.length; j++) {
        let cushion = cushionArray[j];
        if ((isCueBall(bodyA) && bodyB === cushion) || (isCueBall(bodyB) && bodyA === cushion)) {
          collisionMessage = "CUE BALL COLLIDED WITH A CUSHION";
          messageStartFrame = frameCount;
        }
      }
    }
  });

  if (cueStick) World.add(engine.world, cueStick);
  World.add(engine.world, mouseConstraint);
}

// Reset balls to original positions
function startingPositions() {
  const red = redBalls.getBodies();
  for (let i = 0; i < red.length; i++) {
    Body.setPosition(red[i], redStartPositions[i]);
  }
  for (let i = 0; i < colouredBalls.length; i++) {
    Body.setPosition(colouredBalls[i].body, colouredStartPositions[i]);
  }
}

// Randomize only red balls
function randomizeRedBalls() {
  const red = redBalls.getBodies();
  pos = 50    //space to add to avoid the balls to go out from the boundaries
  for (let i = 0; i < red.length; i++) {
    let x = random(poolTable.tableX + pos, poolTable.tableX + poolTable.tableL - pos);
    let y = random(poolTable.tableY + pos, poolTable.tableY + poolTable.tableW - pos);
    Body.setPosition(red[i], { x, y });
  }
}

// Randomize all balls on the table
function randomizeAllBalls() {
  randomizeRedBalls();
  pos = 50
  for (let i = 0; i < colouredBalls.length; i++) {
    let x = random(poolTable.tableX + pos, poolTable.tableX + poolTable.tableL - pos);
    let y = random(poolTable.tableY + pos, poolTable.tableY + poolTable.tableW - pos);
    Body.setPosition(colouredBalls[i].body, { x, y });
  }
}

// Handles all the keyboard actions
function keyPressed() {
  if (key === '1') {
    startingPositions();
  } else if (key === '2') {
    randomizeRedBalls();
  } else if (key === '3') {
    randomizeAllBalls();
  } else if (key === 'C' || key === 'c') {
    if (!cueBall) placingCueBall = true;
  }

  if (keyCode === UP_ARROW) {
    power = min(power + 0.001, maxPower);
  } else if (keyCode === DOWN_ARROW) {
    power = max(power - 0.001, minPower);
  }

  if (keyCode === LEFT_ARROW) {
    cueAngle -= 0.05;
    if (cueVisible && isCueBallStopped()) createCueStick();
  } else if (keyCode === RIGHT_ARROW) {
    cueAngle += 0.05;
    if (cueVisible && isCueBallStopped()) createCueStick();
  }

  if (key === 'F' || key === 'f') {
    flashlightMode = !flashlightMode;
  }
}

// Handles all the mouse actions
function mousePressed() {
  if (placingCueBall && !cueBall) {
    let dx = mouseX - (poolTable.tableX + poolTable.tableL * 0.25);
    let dy = mouseY - (poolTable.tableY + poolTable.tableW / 2);
    let dRadius = poolTable.tableW / 6;

    if (dx * dx + dy * dy <= dRadius * dRadius) {
      cueBall = new Ball(mouseX, mouseY, ballDia / 2, 'white');
      placingCueBall = false;
    } else {
      console.log("Place inside the D zone");
    }
  } else if (cueVisible && cueStick) {
    shootCueStick();
  }
}

// Creating a cue stick 
function createCueStick() {
  if (cueStick) {
    World.remove(engine.world, cueStick);
    cueStick = null;
  }
  let length = 130;
  let gap = 30; // distance between cue stick tip and cue ball
  let offset = length / 2 + gap;

  let x = cueBall.body.position.x - cos(cueAngle) * offset;
  let y = cueBall.body.position.y - sin(cueAngle) * offset;

  cueStick = Bodies.rectangle(x, y, length, 10, {
    isStatic: true,
    chamfer: 8,
    collisionFilter: {
      group: -1,
      category: 0,
      mask: 0
    }
  });

  Body.setAngle(cueStick, cueAngle);
  cueVisible = true;
}

// Shooting the cue ball logic
function shootCueStick() {
  let dx = cueBall.body.position.x - cueStick.position.x;
  let dy = cueBall.body.position.y - cueStick.position.y;
  let length = Math.sqrt(dx * dx + dy * dy);

  if (length > 0) {
    let force = {
      x: (dx / length) * power,
      y: (dy / length) * power
    };
    Body.applyForce(cueBall.body, cueBall.body.position, force);
  }

  World.remove(engine.world, cueStick);
  cueStick = null;
  cueVisible = false;
}

// Checking if cue ball is stopped to show cue stick
function isCueBallStopped() {
  if (!cueBall || !cueBall.body) return false;
  return (
    Math.abs(cueBall.body.velocity.x) < 0.05 &&
    Math.abs(cueBall.body.velocity.y) < 0.05
  );
}

//main drawing loop
function draw() {
  background(28, 28, 28);
  Engine.update(engine);

  poolTable.display();
  redBalls.display(ballDia);

  //coloured balls
  for (i = 0; i < colouredBalls.length; i++) {
    colouredBalls[i].display()
  }

  if (cueBall) {
    cueBall.display();

    if (!cueStick && isCueBallStopped()) {
      createCueStick();
    }

    if (cueVisible && cueStick) {
      fill(139, 69, 19);
      drawVertices(cueStick.vertices);
    }
  }

  // Show cue stick when the cue ball stops and it's not already visible
  if (!cueStick && isCueBallStopped()) {
    createCueStick();
  }

  // Draw cue stick if visible
  if (cueVisible && cueStick) {
    fill(139, 69, 19);
    drawVertices(cueStick.vertices);
  }

  // Displaying a temporary collision message 
  if (frameCount - messageStartFrame < messageDisplayDuration) {
    fill(255, 255, 100);
    textSize(18);
    textAlign(LEFT);
    text(collisionMessage, poolTable.tableX + 550, poolTable.tableY - 50);
  }

  // Adjust Power bar
  fill(255, 127, 80);
  strokeWeight(3);
  stroke(255, 255, 0);
  let powerBarLength = map(power, minPower, maxPower, 5, 200);
  rect(poolTable.tableX + 70, poolTable.tableY - 50, powerBarLength, 20, 10, 10, 0, 0);
  noStroke();

  // Power level text
  fill(255);
  textSize(14);
  textAlign(LEFT);
  text('Adjust Power', poolTable.tableX - 20, poolTable.tableY - 38);


  // Check and remove red balls
  let redBodies = redBalls.getBodies();
  for (let i = redBodies.length - 1; i >= 0; i--) {
    let ball = redBodies[i];
    let pos = ball.position;

    for (let j = 0; j < pockets.length; j++) {
      let pocket = pockets[j];

      if (dist(pos.x, pos.y, pocket.x, pocket.y) < poolTable.pocketSize / 2) {
        World.remove(engine.world, ball);
        redBodies.splice(i, 1);
        lastPottedWasColoured = false;
        break;
      }
    }
  }

  // Checking if any coloured ball has been potted performing other actions
  for (let i = colouredBalls.length - 1; i >= 0; i--) {
    let ball = colouredBalls[i];
    let pos = ball.body.position;

    for (let j = 0; j < pockets.length; j++) {
      let pocket = pockets[j];

      if (dist(pos.x, pos.y, pocket.x, pocket.y) < poolTable.pocketSize / 2) {
        let redRemaining = redBalls.getBodies().length > 0;

        if (redRemaining) {

          if (lastPottedWasColoured) {
            colouredPotError = true;
            colouredErrorFrame = frameCount;
          }
          lastPottedWasColoured = true;

          let spot = colouredStartPositions[i];
          let color = ball.color;
          World.remove(engine.world, ball.body);

          // Create new ball at original position
          let newBall = new Ball(spot.x, spot.y, ballDia / 2, color);
          colouredBalls[i] = newBall;
          console.log('the ball was returned to the original spot because reds are still left!')
        } else {
          World.remove(engine.world, ball.body);
          colouredBalls.splice(i, 1);
          colouredStartPositions.splice(i, 1);
          lastPottedWasColoured = true;
        }
        break;
      }
    }
  }

  // Check if cue ball goes into any pocket
  if (cueBall && cueBall.body) {
    for (let pocket of pockets) {
      let pos = cueBall.body.position;
      if (dist(pos.x, pos.y, pocket.x, pocket.y) < poolTable.pocketSize / 2) {
        World.remove(engine.world, cueBall.body);
        cueBall = null;
        placingCueBall = true;

        // Remove cue stick 
        if (cueStick) {
          World.remove(engine.world, cueStick);
          cueStick = null;
          cueVisible = false;
        }

        // Show message
        fill(255, 76, 76);
        stroke(0);
        textSize(24);
        text("FOUL! CUE BALL POTTED, PLACE IT AGAIN IN THE D ZONE", width / 2 - 250, height / 2);
        break;
      }
    }
  }

  if (placingCueBall) {
    let dx = mouseX - (poolTable.tableX + poolTable.tableL * 0.25);
    let dy = mouseY - (poolTable.tableY + poolTable.tableW / 2);
    let dRadius = poolTable.tableW / 6;

    if (dx * dx + dy * dy <= dRadius * dRadius) {
      fill(255, 255, 255, 150);
    } else {
      fill(255, 0, 0, 150);
    }
    ellipse(mouseX, mouseY, ballDia);
  }

  // Flashlight Mode dark bg
  if (flashlightMode && cueBall && cueBall.body) {
    let cx = cueBall.body.position.x;
    let cy = cueBall.body.position.y;
    let radius = 70;

    noStroke();
    fill(0, 200);
    rect(0, 0, width, height);

    // Erase a circle around cue ball
    erase();
    ellipse(cx, cy, radius * 2);
    noErase();
  }

  //displaying instructions and text
  if (colouredPotError && frameCount - colouredErrorFrame < 180) {
    fill(255, 100, 100);
    textSize(18);
    textAlign(LEFT);
    text("FOUL! TWO COLOURED BALLS WERE POTTED CONSECUTIVELY!", poolTable.tableX + 230, poolTable.tableY + 200);
  }

  textSize(15);
  fill(255);
  if (!cueBall && !placingCueBall) {
    fill(255);
    textSize(18);
    textAlign(LEFT);
    text("Press 'C' to insert the cue ball", poolTable.tableX + 360, poolTable.tableY + 130);
  } else if (placingCueBall) {
    textSize(18);
    textAlign(LEFT);
    text("Click inside the D zone to place the cue ball", poolTable.tableX + 360, poolTable.tableY + 130);
  }
  textSize(18);
  text('Press 1 to reset balls to their starting positions', poolTable.tableX - 20, poolTable.tableY + poolTable.tableW + 50);
  text('Press 2 to reset red balls randomly', poolTable.tableX - 20, poolTable.tableY + poolTable.tableW + 70);
  text('Press 3 to reset all the balls randomly', poolTable.tableX - 20, poolTable.tableY + poolTable.tableW + 90);
  text('Press up and down arrows to adjust the power of each shot', poolTable.tableX + 620,  poolTable.tableY + poolTable.tableW + 50);
  text('Press left and right arrows to adjust the angle of the cue stick', poolTable.tableX + 620,  poolTable.tableY + poolTable.tableW + 70);
  text('Press F to enable the Flashlight Mode', poolTable.tableX + 620,  poolTable.tableY + poolTable.tableW + 90);

  textSize(20);
  text('WELCOME TO THE SNOOKER TABLE', width / 2 - 180, poolTable.tableY - 100);
}

//CLASSES

class PoolTable {
  constructor(x, y, length) {
    this.tableX = x;
    this.tableY = y;
    this.tableL = length;
    this.tableW = this.tableL / 2;
    this.ballDia = this.tableW / 36;
    this.pocketSize = 1.5 * this.ballDia;

    this.cushions = [
      Bodies.rectangle(205, 400, 20, 440, { isStatic: true, chamfer: { radius: 8 } }),
      Bodies.rectangle(1195, 400, 20, 440, { isStatic: true, chamfer: { radius: 8 } }), 
      Bodies.rectangle(455, 645, 450, 20, { isStatic: true, chamfer: { radius: 8 } }), 
      Bodies.rectangle(945, 645, 455, 20, { isStatic: true, chamfer: { radius: 8 } }),  
      Bodies.rectangle(455, 155, 450, 20, { isStatic: true, chamfer: { radius: 8 } }), 
      Bodies.rectangle(945, 155, 455, 20, { isStatic: true, chamfer: { radius: 8 } }), 
    ]
  }

  getCushions() {
    return this.cushions;
  }

  display() {
    // carpet
    noStroke();
    fill('green');
    rect(this.tableX, this.tableY, this.tableL, this.tableW);

    // D-zone line
    let dRadius = this.tableW / 6;
    let dCenterX = this.tableX + this.tableL * 0.25;
    let dCenterY = this.tableY + this.tableW / 2;

    stroke(255);
    strokeWeight(2);
    arc(dCenterX, dCenterY, dRadius * 2, dRadius * 2, HALF_PI, -HALF_PI);
    line(dCenterX, this.tableY, dCenterX, this.tableY + this.tableW);

    // Cushions
    noStroke();
    fill('darkgreen');
    for (let c of this.cushions) {
      drawVertices(c.vertices);
    }

    // Brown wooden boundary
    noFill();
    stroke(89, 44, 0);
    strokeWeight(20);
    strokeJoin(ROUND);
    rect(this.tableX - 10, this.tableY - 10, this.tableL + 20, this.tableW + 20);
    noStroke();

    // Yellow pocket pads
    fill(255, 204, 0);
    this.drawPads();

    // Black holes
    fill('black');
    this.drawPockets();
  }

  drawPads() {
    rect(this.tableX - 22, this.tableY - 22, 25, 20, 15, 0, 0, 0);
    rect(this.tableX + this.tableL - 5, this.tableY - 20, 25, 20, 0, 15, 0, 0);
    rect(this.tableX - 20, this.tableY + this.tableW, 25, 20, 0, 0, 0, 15);
    rect(this.tableX + this.tableL - 5, this.tableY + this.tableW, 25, 20, 0, 0, 15, 0);
    rect(this.tableX + this.tableL / 2 - 12.5, this.tableY - 20, 25, 20);
    rect(this.tableX + this.tableL / 2 - 12.5, this.tableY + this.tableW, 25, 20);
  }

  drawPockets() {
    ellipse(this.tableX + 13, this.tableY + 15, this.pocketSize);
    ellipse(this.tableX + this.tableL / 2, this.tableY + 12, this.pocketSize);
    ellipse(this.tableX + this.tableL - 13, this.tableY + 13, this.pocketSize);
    ellipse(this.tableX + 13, this.tableY + this.tableW - 15, this.pocketSize);
    ellipse(this.tableX + this.tableL / 2, this.tableY + this.tableW - 12, this.pocketSize);
    ellipse(this.tableX + this.tableL - 13, this.tableY + this.tableW - 13, this.pocketSize);
  }
}

class Ball {
  constructor(x, y, radius, color = 'white') {
    this.color = color;
    this.body = Bodies.circle(x, y, radius, {
      restitution: 0.9,
      friction: 0.01,
      render: { fillStyle: color }
    });
    World.add(engine.world, this.body);
  }

  display() {
    if (this.body.circleRadius) {
      fill(this.color);
      ellipse(this.body.position.x, this.body.position.y, this.body.circleRadius * 2);
    } else {
      fill(this.color);
      drawVertices(this.body.vertices);
    }
  }
}

class BallSet {
  constructor(startX, startY, dia) {
    this.balls = [];
    let rows = 5;
    for (let row = 0; row < rows; row++) {
      for (let col = 0; col <= row; col++) {
        let x = startX + row * (dia * Math.sqrt(3) / 2);
        let y = startY + (col - row / 2) * dia;
        let red = Bodies.circle(x, y, dia / 2, {
          restitution: 0.9,
          friction: 0.01,
          render: { fillStyle: 'red' }
        });
        this.balls.push(red);
        World.add(engine.world, red);
      }
    }
  }

  getBodies() {
    return this.balls;
  }

  display(dia) {
    fill(200, 0, 0);
    stroke(0);
    strokeWeight(0.5);
    for (let ball of this.balls) {
      ellipse(ball.position.x, ball.position.y, dia);
    }
  }
}

// ===== Helper Functions =====
function drawVertices(vertices) {
  beginShape();
  for (let i = 0; i < vertices.length; i++) {
    vertex(vertices[i].x, vertices[i].y);
  }
  endShape(CLOSE);
}
