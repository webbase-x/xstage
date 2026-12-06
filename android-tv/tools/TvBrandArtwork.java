import java.awt.*;
import java.awt.geom.*;
import java.awt.image.BufferedImage;
import java.io.File;
import javax.imageio.ImageIO;

/** Offline, deterministic artwork for the TV edition. No small tagline. */
class TvBrandArtwork {
    static final Color CYAN = new Color(19,221,255);
    static final Color NAVY = new Color(3,9,25);
    static void glow(Graphics2D g, Shape shape, Color c, float width) {
        for (int i=5;i>=1;i--) {
            g.setColor(new Color(c.getRed(),c.getGreen(),c.getBlue(),15+(5-i)*12));
            g.setStroke(new BasicStroke(width+i*5,BasicStroke.CAP_ROUND,BasicStroke.JOIN_ROUND));
            g.draw(shape);
        }
        g.setColor(c);g.setStroke(new BasicStroke(width));g.draw(shape);
    }
    static Shape letters(Graphics2D g,String text,float size,double x,double y,double maxWidth) {
        Font font=new Font("SansSerif",Font.BOLD|Font.ITALIC,(int)size);
        Shape raw=font.createGlyphVector(g.getFontRenderContext(),text).getOutline();
        Rectangle2D bounds=raw.getBounds2D();
        double scale=Math.min(1,maxWidth/bounds.getWidth());
        AffineTransform t=new AffineTransform();
        t.translate(x,y);t.scale(scale,scale);
        t.translate(-bounds.getX(),-bounds.getY());
        return t.createTransformedShape(raw);
    }
    static void metal(Graphics2D g,Shape shape,boolean cyan) {
        Rectangle2D b=shape.getBounds2D();
        glow(g,shape,new Color(0,114,250),3);
        g.setPaint(new LinearGradientPaint((float)b.getX(),(float)b.getY(),(float)b.getX(),(float)b.getMaxY(),
          new float[]{0f,.40f,.63f,1f},cyan?new Color[]{new Color(151,255,255),CYAN,new Color(0,104,227),new Color(12,219,255)}:
          new Color[]{Color.WHITE,new Color(231,246,255),new Color(129,171,211),Color.WHITE}));
        g.fill(shape);g.setColor(new Color(214,250,255));g.setStroke(new BasicStroke(1.8f));g.draw(shape);
    }
    static BufferedImage render() {
        BufferedImage im=new BufferedImage(1920,1080,BufferedImage.TYPE_INT_RGB);
        Graphics2D g=im.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_ANTIALIASING,RenderingHints.VALUE_ANTIALIAS_ON);
        g.setRenderingHint(RenderingHints.KEY_RENDERING,RenderingHints.VALUE_RENDER_QUALITY);
        g.setRenderingHint(RenderingHints.KEY_TEXT_ANTIALIASING,RenderingHints.VALUE_TEXT_ANTIALIAS_ON);
        g.setPaint(new RadialGradientPaint(960,530,1100,new float[]{0,.52f,1},new Color[]{new Color(13,56,102),new Color(5,20,53),NAVY}));
        g.fillRect(0,0,1920,1080);
        // Broad stage light beams, kept away from the title.
        for(int side=0;side<2;side++) {
            int x=side==0?190:1730, direction=side==0?1:-1;
            for(int i=0;i<3;i++){
                Path2D beam=new Path2D.Double();beam.moveTo(x+i*40*direction,50);
                beam.lineTo(960+direction*310+i*30*direction,950);beam.lineTo(960-direction*500+i*50*direction,950);beam.closePath();
                g.setPaint(new GradientPaint(x,70,new Color(17,139,255,65),960,950,new Color(0,89,255,0)));g.fill(beam);
                g.setPaint(new RadialGradientPaint(x+i*40*direction,65,65,new float[]{0,.2f,1},new Color[]{Color.WHITE,CYAN,new Color(0,100,255,0)}));
                g.fillOval(x+i*40*direction-65,0,130,130);
            }
        }
        // Low-contrast equalizer as the background, not additional copy.
        int[] bars={4,6,8,5,10,13,8,6,4};
        for(int i=0;i<bars.length;i++)for(int j=0;j<bars[i];j++){
            g.setColor(new Color(14,143,248,20+j*5));g.fillRoundRect(650+i*69,367-j*19,48,13,6,6);
        }
        // Circular stage and soft blue pool of light.
        g.setPaint(new RadialGradientPaint(960,875,710,new float[]{0,1},new Color[]{new Color(0,150,240,150),new Color(0,0,0,0)}));
        g.fillOval(230,750,1460,330);
        g.setPaint(new GradientPaint(0,870,new Color(19,45,78),0,1020,new Color(2,8,24)));
        g.fillRoundRect(260,880,1400,94,90,90);
        g.setPaint(new GradientPaint(0,827,new Color(24,113,171),0,924,new Color(3,15,37)));
        Ellipse2D stage=new Ellipse2D.Double(260,818,1400,120);g.fill(stage);glow(g,stage,CYAN,5);
        // A stylized studio microphone, drawn on a rotated coordinate system.
        Graphics2D mic=(Graphics2D)g.create();mic.translate(1455,205);mic.rotate(.62);
        mic.setPaint(new GradientPaint(-60,20,new Color(33,205,255),60,20,new Color(8,24,67)));
        mic.fillRoundRect(-57,30,114,242,55,55);glow(mic,new RoundRectangle2D.Double(-57,30,114,242,55,55),new Color(25,169,255),3);
        Shape grille=new RoundRectangle2D.Double(-91,-150,182,207,100,100);
        mic.setPaint(new GradientPaint(-85,-110,new Color(196,244,255),85,35,new Color(25,69,120)));mic.fill(grille);
        Shape savedClip=mic.getClip();mic.clip(grille);mic.setColor(new Color(5,31,68,190));mic.setStroke(new BasicStroke(5));
        for(int z=-300;z<300;z+=18){mic.drawLine(z,-175,z+220,70);mic.drawLine(z,-175,z-220,70);}
        mic.setClip(savedClip);glow(mic,grille,CYAN,4);
        mic.setPaint(new GradientPaint(0,3,Color.WHITE,0,48,new Color(43,126,184)));mic.fillRoundRect(-92,2,184,36,16,16);mic.dispose();
        // A bold brand with one readable product line: no micro text.
        Shape x=letters(g,"X",380,188,285,375);
        metal(g,x,true);
        Shape stageName=letters(g,"-Stage",315,x.getBounds2D().getMaxX()+16,330,1120);
        metal(g,stageName,false);
        Shape karaoke=letters(g,"KARAOKE",218,188,604,1130);metal(g,karaoke,false);
        Rectangle2D k=karaoke.getBounds2D();double tvX=k.getMaxX()+42;
        RoundRectangle2D tv=new RoundRectangle2D.Double(tvX,589,365,200,46,46);
        g.setPaint(new GradientPaint(0,589,new Color(255,213,57),0,789,new Color(240,72,8)));g.fill(tv);
        glow(g,tv,new Color(255,187,38),4);
        Shape tvText=letters(g,"TV",180,tvX+42,616,280);g.setColor(Color.WHITE);g.fill(tvText);
        g.dispose();return im;
    }
    public static void main(String[] args) throws Exception {
        if(args.length!=2)throw new IllegalArgumentException("banner and welcome output required");
        BufferedImage full=render();
        BufferedImage small=new BufferedImage(320,180,BufferedImage.TYPE_INT_RGB);
        Graphics2D g=small.createGraphics();
        g.setRenderingHint(RenderingHints.KEY_INTERPOLATION,RenderingHints.VALUE_INTERPOLATION_BICUBIC);
        g.drawImage(full,0,0,320,180,null);g.dispose();
        ImageIO.write(small,"png",new File(args[0]));
        ImageIO.write(full,"png",new File(args[1]));
    }
}
